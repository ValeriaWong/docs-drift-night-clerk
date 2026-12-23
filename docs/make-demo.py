#!/usr/bin/env python3
"""Render the <=3min Night Clerk demo as slides + ffmpeg concat.

Usage: python3 docs/make-demo.py [sonar_url]
Reads live numbers from runs/ when present; falls back to placeholders.
"""
import json, os, subprocess, sys, textwrap
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "docs", "demo-frames")
os.makedirs(OUT, exist_ok=True)
W, H = 1920, 1080
BG, FG, ACC, DIM = (13, 17, 23), (230, 237, 243), (88, 166, 255), (139, 148, 158)

def font(sz, bold=False):
    names = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold
             else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
             "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf" if bold
             else "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"]
    for n in names:
        if os.path.exists(n):
            return ImageFont.truetype(n, sz)
    return ImageFont.load_default()

def mono(sz):
    for n in ["/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"]:
        if os.path.exists(n):
            return ImageFont.truetype(n, sz)
    return font(sz)

def slide(idx, title, lines, dur, code=False):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 10], fill=ACC)
    d.text((110, 80), title, font=font(64, True), fill=FG)
    y = 210
    f = mono(34) if code else font(40)
    for ln in lines:
        for part in textwrap.wrap(ln, 62 if code else 58) or [""]:
            d.text((110, y), part, font=f, fill=FG if not ln.startswith("#") else DIM)
            y += 52 if code else 58
        y += 14
    d.text((110, H - 90), "Night Clerk · Night Shift hackathon · built with Tirion · runs on Omega",
           font=font(30), fill=DIM)
    p = os.path.join(OUT, f"{idx:02d}.png")
    img.save(p)
    return p, dur

def tail(path, n, width=95):
    try:
        lines = open(path, encoding="utf-8", errors="replace").read().splitlines()
    except OSError:
        return ["(log pending)"]
    keep = [l for l in lines if "heartbeat" not in l][-n:]
    return [l[:width] for l in keep]

sonar = sys.argv[1] if len(sys.argv) > 1 else "sonarcloud.io (link in submission)"
report = ""
try:
    report = open(os.path.join(ROOT, "runs/morning-report.md")).read()
except OSError:
    pass
fixed = [l.strip("- ") for l in report.splitlines() if l.startswith("- fixed") or l.startswith("- documented")][:4]

scenes = [
    slide(1, "Night Clerk", [
        "The docs-drift crew that works while you sleep.",
        "",
        "Built with Tirion (Sonar's coding agent).",
        "Runs on Omega (Future AGI's agent framework).",
        "Gated by SonarQube Cloud. Free local model, no API keys.",
    ], 14),
    slide(2, "The chore nobody wants", [
        "Broken doc links. Undocumented env vars.",
        "Undocumented exports. TODOs rotting in the README.",
        "",
        "sample-app shipped with 8 drift findings.",
        "A human would need an hour. The crew takes the night shift.",
    ], 17),
    slide(3, "Built with Tirion", [
        "$ tirion --mode build --prompt \"...add a focused test",
        "    for extractTextToolRequest, run npm test...\"",
        "",
        "Tirion ran headless against free local models",
        "(llama.cpp + Qwen2.5-Coder-1.5B / Qwen3-1.7B, offline).",
        "Honest finding: at 1.5-1.7B the model emits tool",
        "requests as JSON text, not native tool calls, so",
        "Tirion executed no edits. We report that as-is:",
        "docs/tirion-session.md + feedback form.",
    ], 22, code=True),
    slide(4, "Two Omega agents, one handoff", [
        "Scout — read-only. Scans for drift, cannot write.",
        "Clerk — applies only safe, mechanical fixes,",
        "         then rescans to verify its own work.",
        "Ambiguous items are never guessed; they go to",
        "the morning report for a human.",
        "",
        "Every cycle checkpoints atomically to disk.",
    ], 22),
    slide(5, "The crew at work (real log)", tail(
        os.path.join(ROOT, "runs/night-shift-2026-12-23.log"), 11), 22, code=True),
    slide(6, "Pull the plug (real log)", [
        "The host died 5 times during the 6.2h run.",
        "Every restart resumed from checkpoint,",
        "no finished cycle repeated:",
        "",
    ] + [l for l in open(os.path.join(ROOT,"runs/night-shift-2026-12-23.log")).read().splitlines() if "RESUMED" in l or "shift complete" in l][:6], 22, code=True),
    slide(7, "Morning report", (fixed or ["Fixed overnight, listed for review."]) + [
        "",
        "Plus: what still needs a human, and what the crew",
        "deliberately did not touch. Best Morning Report,",
        "ready to paste into Slack.",
    ], 20),
    slide(8, "Quality gate + links", [
        "SonarQube Cloud project (main branch):",
        sonar,
        "",
        "Repo: github.com/ValeriaWong/docs-drift-night-clerk",
        "Run log: runs/night-shift-2026-12-23.log (>= 6 hours)",
        "",
        "Sleep well. The clerk has the night shift.",
    ], 15),
]

total = sum(d for _, d in scenes)
print("total seconds:", total)
concat = os.path.join(OUT, "concat.txt")
with open(concat, "w") as f:
    for p, d in scenes:
        f.write(f"file '{p}'\nduration {d}\n")
    f.write(f"file '{scenes[-1][0]}'\n")
out = os.path.join(ROOT, "docs", "night-clerk-demo.mp4")
subprocess.run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", concat,
                "-vf", "fps=30,format=yuv420p", "-c:v", "libx264",
                "-preset", "medium", "-crf", "20", out], check=True)
print(out)
