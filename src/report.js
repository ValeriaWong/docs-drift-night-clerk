export function morningReport(data) {
  const cycles = Object.values(data.results ?? {}).filter((r) => r && typeof r === "object" && "cycle" in r);
  const applied = cycles.flatMap((c) => c.applied ?? []);
  const last = cycles[cycles.length - 1];
  const lines = [
    "# Morning Report — Night Clerk",
    "",
    `Shift started: ${data.startedAt}`,
    `Cycles completed: ${cycles.length}`,
    "",
    "## What we fixed while you slept",
    "",
    ...(applied.length ? [...new Set(applied)].map((a) => `- ${a}`) : ["- Nothing needed fixing. Suspiciously tidy."]),
    "",
    "## What still needs a human",
    "",
    ...(last?.remainingFindings?.length
      ? last.remainingFindings.map((f) => `- ${f}`)
      : ["- Nothing. The docs and the code agree, for once."]),
    "",
    "## Honest notes",
    "",
    "- Safe mechanical fixes only; anything ambiguous was left above, not guessed.",
    "- Every cycle is checkpointed; a crash resumes without repeating finished work.",
    "",
  ];
  return lines.join("\n");
}
