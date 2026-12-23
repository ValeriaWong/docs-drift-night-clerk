# Night Clerk — docs-drift crew that works while you sleep

Built for the **Night Shift** hackathon (WeMakeDevs × Sonar × Future AGI):
built with **Tirion**, run on **Omega**, checked by **SonarQube Cloud**.

Every dev team has the same boring chore: the docs drift away from the code.
Links break when files move, new env vars never reach `.env.example`, and
exported functions ship undocumented. Nobody wants to fix it, and nobody
trusts an agent to fix it unsupervised.

Night Clerk is a two-agent Omega crew that does exactly that chore overnight,
with guardrails that make the morning handover trustworthy:

- **Scout** (read-only) scans the target repo for documentation drift:
  broken markdown links, undocumented env vars, undocumented exported
  functions, and TODO/FIXME markers.
- **Clerk** applies only *safe mechanical* fixes — link rewrites when the
  target is unambiguous, `.env.example` entries, API doc stubs — then
  re-scans to verify. Anything ambiguous is left in the morning report,
  never guessed at while nobody is watching.
- **Crash-safe**: every cycle is checkpointed to disk atomically
  (`runs/checkpoint.json`). Kill the process mid-shift, restart it, and it
  resumes from the last completed cycle without repeating finished work —
  the pull-the-plug test.
- **Morning report**: `runs/morning-report.md` says what was fixed, what
  still needs a human, and what the crew deliberately did not touch.
- **Free local model**: the agents run on a local model served over an
  OpenAI-compatible endpoint (llama.cpp / Ollama / LM Studio). No paid API.
  If the small local model fails to drive a tool call, the same deterministic
  tool runs as a fallback and the log says so honestly.

## How Tirion, Omega and SonarQube work together

- **Tirion** is the coding agent used to build and review this project
  (headless `tirion --prompt` sessions against the same free local model;
  see `docs/tirion-session.md`). Sonar's quality checks are part of how
  Tirion works, and the repo is connected to SonarQube Cloud with the
  quality gate passing on `main`.
- **Omega** (`@future-agi/omega-core` / `omega-sdk` / `omega-memory`) runs
  the crew: two agents with clear roles, typed tools, and a handoff from
  Scout's triage to Clerk's fix-and-verify.
- The crew's own findings feed the same loop a human team uses: drift found
  overnight becomes either a safe fix or a morning-report item, and
  SonarQube gates the code that does it.

## Run it

Prerequisites: Node.js 22.18+, and a free local model endpoint. Any of:

```bash
# llama.cpp (what the submitted run used)
llama-server -m qwen2.5-coder-1.5b-instruct-q4_k_m.gguf --port 8080 --jinja
# submitted run: started on Qwen2.5-Coder-1.5B; after the host wiped the
# model file mid-run it resumed on Qwen3-1.7B Q4_K_M (LOCAL_MODEL=qwen3-1.7b).
# The run log shows the switch; checkpoint/resume carried the shift through.

# or Ollama
ollama pull qwen2.5-coder:1.5b && ollama serve   # then set LOCAL_MODEL_BASE_URL=http://127.0.0.1:11434/v1
```

```bash
npm install
cp .env.example .env   # adjust if your endpoint differs
npm test
npm start              # 6.2-hour shift by default; see .env.example
```

Point it at your own repo with `TARGET_DIR=/path/to/repo npm start`.
The bundled `sample-app/` is a small real codebase with typical drift for
the crew to work on.

For a quick demo instead of a full shift:

```bash
TOTAL_HOURS=0.01 CYCLE_MINUTES=1 npm start
```

## Pull-the-plug test

Start a shift, kill the process mid-cycle (`Ctrl-C` or `kill`), start it
again. The log shows `RESUMED from checkpoint`, completed cycles are
skipped, and no fix is applied twice.

## Layout

- `src/scanner.js` — drift detection (links, env vars, exports, TODOs)
- `src/fixer.js` — safe mechanical fixes only
- `src/crew.js` — the Omega Scout + Clerk agents and their tools
- `src/state.js` — atomic checkpointing / resume
- `src/run-night-shift.js` — the unattended shift loop with heartbeat log
- `src/report.js` — morning report generation
- `sample-app/` — target codebase with real drift
- `runs/` — timestamped run logs and the morning report

## Tools used

Tirion (primary coding agent), Omega, SonarQube Cloud, llama.cpp +
Qwen2.5-Coder-1.5B (free local model). Other AI assistance used during
development is disclosed in `docs/tirion-session.md`.
