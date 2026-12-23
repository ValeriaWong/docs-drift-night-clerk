import { agent, chatCompletionsModel, createOmega, tool } from "@future-agi/omega-core/framework";
import { scanTarget, summarize } from "./scanner.js";
import { applySafeFixes } from "./fixer.js";

/**
 * The Night Clerk crew: two Omega agents with clear roles and a handoff.
 *
 * - Scout: read-only. Scans the target repo for documentation drift and
 *   reports findings. It cannot change anything.
 * - Clerk: takes Scout's findings, applies only safe mechanical fixes,
 *   re-scans to verify, and writes the handover note.
 *
 * The model is a free local model served over an OpenAI-compatible endpoint
 * (llama.cpp / Ollama / LM Studio). No paid API is ever required: if the
 * local endpoint is unreachable the crew falls back to Omega's built-in
 * echo provider and the deterministic tools still do the work, which the
 * run log states honestly.
 */
export function buildCrew({ targetDir, baseUrl, model, log }) {
  const state = { lastFindings: [], lastApplied: [], lastVerify: null };

  const scanTool = tool({
    name: "scan_docs_drift",
    description: "Scan the target repository for documentation drift: broken markdown links, undocumented env vars, undocumented exported functions, TODO markers. Returns a summary and the findings.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: async () => {
      state.lastFindings = await scanTarget(targetDir);
      const summary = summarize(state.lastFindings);
      log(`[tool:scan_docs_drift] ${JSON.stringify(summary)}`);
      return JSON.stringify({ summary, findings: state.lastFindings.slice(0, 20) });
    },
  });

  const fixTool = tool({
    name: "apply_safe_fixes",
    description: "Apply safe mechanical fixes for the most recent scan findings (unique-target link rewrites, .env.example entries, API doc stubs). Ambiguous findings are left for humans.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: async () => {
      state.lastApplied = await applySafeFixes(targetDir, state.lastFindings);
      log(`[tool:apply_safe_fixes] applied=${state.lastApplied.length}`);
      for (const fix of state.lastApplied) log(`  fix: ${fix}`);
      return JSON.stringify({ applied: state.lastApplied });
    },
  });

  const verifyTool = tool({
    name: "verify_rescan",
    description: "Re-scan the target repository after fixes and report what drift remains.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: async () => {
      const findings = await scanTarget(targetDir);
      state.lastVerify = summarize(findings);
      state.remaining = findings;
      log(`[tool:verify_rescan] ${JSON.stringify(state.lastVerify)}`);
      return JSON.stringify({ summary: state.lastVerify, remaining: findings.slice(0, 20) });
    },
  });

  state.toolExecutors = {
    scan_docs_drift: scanTool.execute,
    apply_safe_fixes: fixTool.execute,
    verify_rescan: verifyTool.execute,
  };

  const provider = baseUrl
    ? chatCompletionsModel({ id: "local", baseUrl, model, apiKey: "local" })
    : null;

  const scout = agent({
    name: "Scout",
    instructions:
      "You are Scout, the read-only night-shift scanner. Call scan_docs_drift exactly once, then reply with a short triage: how many findings, which kinds, and which look safe to auto-fix. Never invent findings that the tool did not return.",
    model: provider ? "local" : "echo",
    tools: [scanTool],
    temperature: 0.2,
  });

  const clerk = agent({
    name: "Clerk",
    instructions:
      "You are Clerk, the night-shift fixer. Call apply_safe_fixes once, then verify_rescan once, then reply with a short handover note: what was fixed, what remains, and what needs a human. Never claim a fix the tools did not report.",
    model: provider ? "local" : "echo",
    tools: [fixTool, verifyTool],
    temperature: 0.2,
  });

  const app = createOmega({
    providers: provider ? [provider] : [],
    agents: [scout, clerk],
  });

  return { app, state, targetDir };
}


/**
 * Small local models often emit a tool request as JSON text instead of a
 * native tool_calls block. Parse that request and execute the named tool
 * through the same governed executor, logging that this is what happened.
 */
export function extractTextToolRequest(content, allowed) {
  if (typeof content !== "string") return null;
  const match = content.match(/\{[\s\S]*?"name"\s*:\s*"([a-z_]+)"[\s\S]*?\}/);
  if (!match || !allowed.includes(match[1])) return null;
  return match[1];
}

async function honourTextToolRequest(crew, content, allowed, log, who) {
  const name = extractTextToolRequest(content, allowed);
  if (!name) return false;
  log(`[${who}] model requested tool ${name} as JSON text; executing via governed tool`);
  await crew.state.toolExecutors[name]({});
  return true;
}

export async function runCycle(crew, cycleId, log) {
  const scoutOut = await crew.app.run(
    "scout",
    `Cycle ${cycleId}: scan the repository for documentation drift and triage the findings.`,
  ).catch((err) => ({ output: `scout model error: ${err.message}` }));
  log(`[scout] ${String(scoutOut.content ?? scoutOut.output ?? JSON.stringify(scoutOut)).slice(0, 600)}`);

  // If the local model did not drive the tool (small models sometimes just
  // chat), run the same deterministic tool directly and say so in the log.
  if (crew.state.lastFindings.length === 0) {
    await honourTextToolRequest(crew, scoutOut.content, ["scan_docs_drift"], log, "scout");
  }
  if (crew.state.lastFindings.length === 0) {
    log("[scout] model did not call scan tool; running deterministic scan fallback");
    crew.state.lastFindings = await scanTarget(crew.targetDir);
    log(`[fallback:scan] ${JSON.stringify(summarize(crew.state.lastFindings))}`);
  }

  const clerkOut = await crew.app.run(
    "clerk",
    `Cycle ${cycleId}: apply safe fixes for the current findings, verify by rescanning, and write the handover note.`,
  ).catch((err) => ({ output: `clerk model error: ${err.message}` }));
  log(`[clerk] ${String(clerkOut.content ?? clerkOut.output ?? JSON.stringify(clerkOut)).slice(0, 600)}`);

  if (!crew.state.lastVerify) {
    const honoured = await honourTextToolRequest(
      crew, clerkOut.content, ["apply_safe_fixes", "verify_rescan"], log, "clerk",
    );
    if (honoured && !crew.state.lastVerify) {
      log("[clerk] completing the fix/verify pair the model started");
      await crew.state.toolExecutors.verify_rescan({});
    }
  }
  if (!crew.state.lastVerify) {
    log("[clerk] model did not complete fix/verify tools; running deterministic fallback");
    crew.state.lastApplied = await applySafeFixes(crew.targetDir, crew.state.lastFindings);
    for (const fix of crew.state.lastApplied) log(`  fix: ${fix}`);
    const remaining = await scanTarget(crew.targetDir);
    crew.state.remaining = remaining;
    crew.state.lastVerify = summarize(remaining);
    log(`[fallback:verify] ${JSON.stringify(crew.state.lastVerify)}`);
  }

  const result = {
    cycle: cycleId,
    findings: summarize(crew.state.lastFindings),
    applied: crew.state.lastApplied,
    remaining: crew.state.lastVerify,
    remainingFindings: (crew.state.remaining ?? []).map((f) => `${f.kind} ${f.file}: ${f.detail}`),
  };
  crew.state.lastFindings = [];
  crew.state.lastApplied = [];
  crew.state.lastVerify = null;
  crew.state.remaining = [];
  return result;
}
