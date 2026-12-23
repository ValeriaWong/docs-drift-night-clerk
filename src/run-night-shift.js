import { appendFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildCrew, runCycle } from "./crew.js";
import { Checkpoint } from "./state.js";
import { morningReport } from "./report.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const targetDir = process.env.TARGET_DIR ?? path.join(root, "sample-app");
const runsDir = path.join(root, "runs");
const cycleMinutes = Number(process.env.CYCLE_MINUTES ?? "10");
const totalHours = Number(process.env.TOTAL_HOURS ?? "6.2");
const baseUrl = process.env.LOCAL_MODEL_BASE_URL ?? "http://127.0.0.1:8080/v1";
const model = process.env.LOCAL_MODEL ?? "qwen2.5-coder-1.5b-instruct";

await mkdir(runsDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const logFile = process.env.RUN_LOG ?? path.join(runsDir, `night-shift-${stamp}.log`);
const checkpoint = new Checkpoint(process.env.CHECKPOINT_FILE ?? path.join(runsDir, "checkpoint.json"));

function log(line) {
  const entry = `${new Date().toISOString()} ${line}`;
  console.log(entry);
  appendFile(logFile, entry + "\n").catch(() => {});
}

const { resumed, data } = await checkpoint.load({
  startedAt: new Date().toISOString(),
  completedSteps: [],
  results: {},
});
log(`=== Night Clerk shift ${resumed ? "RESUMED from checkpoint" : "started"} ===`);
log(`target=${targetDir} model=${model} endpoint=${baseUrl} cycleMinutes=${cycleMinutes} totalHours=${totalHours}`);
log(`checkpoint completedSteps=${data.completedSteps.length} startedAt=${data.startedAt}`);

const crew = buildCrew({ targetDir, baseUrl, model, log });
const startedMs = Date.parse(data.startedAt);
const deadlineMs = startedMs + totalHours * 3600_000;
let cycle = data.completedSteps.filter((s) => s.startsWith("cycle-")).length;

while (Date.now() < deadlineMs) {
  cycle += 1;
  const cycleId = `cycle-${cycle}`;
  const { skipped, result } = await checkpoint.step(cycleId, async () => {
    log(`--- ${cycleId} begin (elapsed ${((Date.now() - startedMs) / 3600000).toFixed(2)}h) ---`);
    const r = await runCycle(crew, cycle, log);
    log(`--- ${cycleId} done findings=${r.findings.total} applied=${r.applied.length} remaining=${r.remaining.total} ---`);
    return r;
  });
  if (skipped) log(`--- ${cycleId} already completed before crash; skipping (no repeated work) ---`);

  const remainingMs = deadlineMs - Date.now();
  if (remainingMs <= 0) break;
  const sleepMs = Math.min(cycleMinutes * 60_000, remainingMs);
  log(`watching: next cycle in ${Math.round(sleepMs / 60000)} min; heartbeat every 60s`);
  const wakeAt = Date.now() + sleepMs;
  while (Date.now() < wakeAt) {
    await new Promise((r) => setTimeout(r, Math.min(60_000, wakeAt - Date.now())));
    if (Date.now() < wakeAt) {
      log(`heartbeat elapsed=${((Date.now() - startedMs) / 3600000).toFixed(2)}h cyclesCompleted=${checkpoint.data.completedSteps.length}`);
    }
  }
}

const report = morningReport(checkpoint.data);
await writeFile(path.join(runsDir, "morning-report.md"), report);
log("=== shift complete; morning report written to runs/morning-report.md ===");
log(report.split("\n").slice(0, 12).join(" | "));
