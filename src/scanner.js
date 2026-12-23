import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const SKIP_DIRS = new Set(["node_modules", ".git", ".local", "runs", ".omega"]);
const TEXT_EXT = new Set([".md", ".js", ".mjs", ".ts", ".json", ".txt", ".yml", ".yaml", ".toml"]);

export async function walkFiles(root, base = root) {
  const out = [];
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) out.push(...(await walkFiles(path.join(root, entry.name), base)));
    } else if (entry.isFile()) {
      out.push(path.relative(base, path.join(root, entry.name)));
    }
  }
  return out.sort();
}

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * Scan a target directory for documentation drift.
 * Returns findings: {kind, file, detail, fixable, suggestion}
 */
export async function scanTarget(targetDir) {
  const findings = [];
  const files = await walkFiles(targetDir);
  const byBasename = new Map();
  for (const f of files) {
    const b = path.basename(f);
    if (!byBasename.has(b)) byBasename.set(b, []);
    byBasename.get(b).push(f);
  }

  const envExample = new Set();
  const envExamplePath = path.join(targetDir, ".env.example");
  if (await exists(envExamplePath)) {
    for (const line of (await readFile(envExamplePath, "utf8")).split("\n")) {
      const m = line.match(/^([A-Z][A-Z0-9_]*)=/);
      if (m) envExample.add(m[1]);
    }
  }

  let docsText = "";
  for (const f of files) {
    if (f.endsWith(".md")) docsText += "\n" + (await readFile(path.join(targetDir, f), "utf8").catch(() => ""));
  }

  for (const file of files) {
    if (!TEXT_EXT.has(path.extname(file))) continue;
    const abs = path.join(targetDir, file);
    const text = await readFile(abs, "utf8").catch(() => "");
    const lines = text.split("\n");

    if (file.endsWith(".md")) {
      for (const m of text.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
        const link = m[1];
        if (/^(https?:|mailto:|#)/.test(link)) continue;
        const clean = link.split("#")[0];
        if (!clean) continue;
        const resolved = path.normalize(path.join(path.dirname(file), clean));
        if (!(await exists(path.join(targetDir, resolved)))) {
          const candidates = byBasename.get(path.basename(clean)) ?? [];
          findings.push({
            kind: "broken-link",
            file,
            detail: `link target missing: ${link}`,
            fixable: candidates.length === 1,
            suggestion: candidates.length === 1 ? candidates[0] : null,
            link,
          });
        }
      }
    }

    if (/\.(js|mjs|ts)$/.test(file)) {
      for (const m of text.matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) {
        if (!envExample.has(m[1])) {
          findings.push({
            kind: "undocumented-env",
            file,
            detail: `env var ${m[1]} used but not in .env.example`,
            fixable: true,
            suggestion: m[1],
          });
        }
      }
      for (const m of text.matchAll(/export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/g)) {
        if (!docsText.includes(m[1])) {
          findings.push({
            kind: "undocumented-export",
            file,
            detail: `exported function ${m[1]} not mentioned in any markdown doc`,
            fixable: true,
            suggestion: m[1],
          });
        }
      }
    }

    lines.forEach((line, i) => {
      const m = line.match(/\b(TODO|FIXME|XXX)\b[:\s]*(.*)/);
      if (m && !file.endsWith("scanner.js")) {
        findings.push({
          kind: "todo-marker",
          file,
          detail: `line ${i + 1}: ${m[1]} ${m[2].slice(0, 80)}`,
          fixable: false,
          suggestion: null,
        });
      }
    });
  }

  // de-duplicate identical findings
  const seen = new Set();
  return findings.filter((f) => {
    const key = `${f.kind}|${f.file}|${f.detail}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function summarize(findings) {
  const byKind = {};
  for (const f of findings) byKind[f.kind] = (byKind[f.kind] ?? 0) + 1;
  return { total: findings.length, fixable: findings.filter((f) => f.fixable).length, byKind };
}
