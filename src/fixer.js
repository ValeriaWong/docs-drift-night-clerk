import { appendFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Apply only safe, mechanical fixes. Anything ambiguous is left for the
 * morning report instead of being guessed at while nobody is watching.
 * Returns a list of applied fix descriptions.
 */
export async function applySafeFixes(targetDir, findings) {
  const applied = [];
  const envVarsToAdd = new Set();
  const exportsToDocument = [];

  for (const finding of findings) {
    if (!finding.fixable) continue;
    if (finding.kind === "broken-link" && finding.suggestion) {
      const abs = path.join(targetDir, finding.file);
      const text = await readFile(abs, "utf8");
      const rel = path.relative(path.dirname(finding.file), finding.suggestion).split(path.sep).join("/");
      const fixed = text.split(`](${finding.link})`).join(`](${rel})`);
      if (fixed !== text) {
        await writeFile(abs, fixed);
        applied.push(`fixed broken link in ${finding.file}: ${finding.link} -> ${rel}`);
      }
    } else if (finding.kind === "undocumented-env") {
      envVarsToAdd.add(finding.suggestion);
    } else if (finding.kind === "undocumented-export") {
      exportsToDocument.push(finding);
    }
  }

  if (envVarsToAdd.size > 0) {
    const envPath = path.join(targetDir, ".env.example");
    let existing = "";
    try {
      existing = await readFile(envPath, "utf8");
    } catch {
      existing = "";
    }
    const additions = [...envVarsToAdd].filter((v) => !existing.includes(`${v}=`));
    if (additions.length > 0) {
      const block = additions.map((v) => `${v}=`).join("\n") + "\n";
      await appendFile(envPath, (existing.endsWith("\n") || existing === "" ? "" : "\n") + block);
      applied.push(`documented env vars in .env.example: ${additions.join(", ")}`);
    }
  }

  if (exportsToDocument.length > 0) {
    const apiPath = path.join(targetDir, "docs", "API.md");
    let existing = "";
    try {
      existing = await readFile(apiPath, "utf8");
    } catch {
      existing = "# API\n\nAuto-maintained by the Night Clerk. Stubs below need a human description.\n";
    }
    const fresh = exportsToDocument.filter((f) => !existing.includes(f.suggestion));
    if (fresh.length > 0) {
      const { mkdir } = await import("node:fs/promises");
      await mkdir(path.dirname(apiPath), { recursive: true });
      const block = fresh.map((f) => `\n## ${f.suggestion}\n\nDefined in \`${f.file}\`. TODO: describe behaviour.\n`).join("");
      await writeFile(apiPath, existing + block);
      applied.push(`added API doc stubs: ${fresh.map((f) => f.suggestion).join(", ")}`);
    }
  }

  return applied;
}
