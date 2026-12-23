# Submission texts (WeMakeDevs Night Shift)
Deadline 2026-12-24 02:29 Beijing. Form: https://www.wemakedevs.org/hackathons/nightshift/submit

- Title: Night Clerk — Docs Drift Night Crew
- Demo video: https://youtu.be/IBzxBYoy0Yc (unlisted, 169s)
- GitHub: https://github.com/ValeriaWong/docs-drift-night-clerk
- SonarQube: https://sonarcloud.io/project/overview?id=ValeriaWong_docs-drift-night-clerk (gate Passed on main)
- Run log: https://github.com/ValeriaWong/docs-drift-night-clerk/tree/main/runs
- Radio: Good

## Chore text
Documentation drift is the chore every team postpones: broken links in the
README, env vars nobody documented, exports with no API docs, TODOs rotting
in place. Night Clerk takes that shift. Two Omega agents work as a crew:
Scout is read-only and scans the repo for drift (broken relative links,
undocumented env vars, undocumented exports, TODO/FIXME markers); Clerk
receives Scout's findings and applies only safe, mechanical fixes — rewriting
a broken link when exactly one target exists, documenting env vars in
.env.example, adding API doc stubs — then rescans to verify its own work.
Anything ambiguous is never guessed; it lands in the morning report for a
human. Every cycle checkpoints atomically to disk, so if the host dies the
crew resumes without repeating finished work — during our submitted 6.2-hour
run the host died five times and the log shows each RESUMED restart. It runs
entirely on a free local model (llama.cpp + Qwen), no API keys. Cycle 1 fixed
3 of 8 findings in sample-app; the remaining 5 need a human and are listed in
runs/morning-report.md.

## Morning report textbox
Paste runs/morning-report.md verbatim.

## Feedback
Use docs/feedback-draft.md (Tirion + Omega sections), updated with Qwen3
sessions: five build sessions, two free local models, no native tool calls.
