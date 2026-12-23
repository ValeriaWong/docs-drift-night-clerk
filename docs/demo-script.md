# Demo video script (<= 3:00)

1. 0:00 Title — Night Clerk: the docs-drift crew that works while you sleep.
   Built with Tirion, run on Omega, gated by SonarQube.
2. 0:15 The chore — broken links, undocumented env vars, undocumented
   exports in sample-app. Nobody wants this job.
3. 0:35 Built with Tirion — headless tirion --prompt session against a free
   local model adding a test; npm test green.
4. 1:00 The crew — Scout (read-only scan) hands off to Clerk (safe fixes +
   verify rescan) on Omega; cycle log with timestamps.
5. 1:40 Pull the plug — kill mid-shift, restart, RESUMED from checkpoint,
   completed cycle skipped, no fix applied twice.
6. 2:10 The 6-hour run — log span, heartbeat, cycles; morning report:
   fixed / needs a human / deliberately not touched.
7. 2:40 SonarQube quality gate passing + repo link. End card.
