import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { scanTarget, summarize } from "../src/scanner.js";
import { applySafeFixes } from "../src/fixer.js";
import { Checkpoint } from "../src/state.js";
import { morningReport } from "../src/report.js";

async function fixture() {
  const dir = await mkdtemp(path.join(tmpdir(), "night-clerk-"));
  await mkdir(path.join(dir, "docs"), { recursive: true });
  await mkdir(path.join(dir, "src"), { recursive: true });
  await writeFile(path.join(dir, "README.md"), "# App\n\n[setup](guide/setup.md)\n[missing](docs/nope.md)\n");
  await writeFile(path.join(dir, "docs", "setup.md"), "# Setup\n");
  await writeFile(path.join(dir, ".env.example"), "PORT=3000\n");
  await writeFile(
    path.join(dir, "src", "index.js"),
    "export function greet() { return process.env.MY_KEY; }\n",
  );
  return dir;
}

test("scanner finds drift and fixer repairs the safe parts", async () => {
  const dir = await fixture();
  const findings = await scanTarget(dir);
  const summary = summarize(findings);
  assert.equal(summary.byKind["broken-link"], 2);
  assert.equal(summary.byKind["undocumented-env"], 1);
  assert.equal(summary.byKind["undocumented-export"], 1);

  const applied = await applySafeFixes(dir, findings);
  assert.ok(applied.length >= 3);
  const readme = await readFile(path.join(dir, "README.md"), "utf8");
  assert.match(readme, /docs\/setup\.md/);
  const env = await readFile(path.join(dir, ".env.example"), "utf8");
  assert.match(env, /MY_KEY=/);
  const api = await readFile(path.join(dir, "docs", "API.md"), "utf8");
  assert.match(api, /greet/);

  const after = summarize(await scanTarget(dir));
  assert.equal(after.byKind["broken-link"], 1); // only the unfixable one remains
});

test("checkpoint resumes without repeating completed steps", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "night-clerk-state-"));
  const file = path.join(dir, "checkpoint.json");
  const first = new Checkpoint(file);
  await first.load({ startedAt: "2026-12-23T00:00:00Z", completedSteps: [], results: {} });
  let runs = 0;
  await first.step("cycle-1", async () => { runs += 1; return { cycle: 1 }; });

  const second = new Checkpoint(file);
  const { resumed } = await second.load({ startedAt: "x", completedSteps: [], results: {} });
  assert.equal(resumed, true);
  const { skipped } = await second.step("cycle-1", async () => { runs += 1; return { cycle: 1 }; });
  assert.equal(skipped, true);
  assert.equal(runs, 1);
});

test("morning report lists fixes and leftovers", () => {
  const report = morningReport({
    startedAt: "2026-12-23T00:00:00Z",
    results: {
      "cycle-1": {
        cycle: 1,
        applied: ["fixed broken link in README.md"],
        remainingFindings: ["broken-link README.md: link target missing: docs/nope.md"],
      },
    },
  });
  assert.match(report, /Morning Report/);
  assert.match(report, /fixed broken link/);
  assert.match(report, /needs a human/);
});
