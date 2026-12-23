# Feedback draft — Tirion + Omega (Night Shift)

## Tirion
- What worked: headless `tirion --prompt` with a free local llama.cpp model
  (llamacpp preset, no-auth loopback) worked after config; doctor output is
  genuinely diagnostic (it caught the home-directory permission issue and
  told me the exact fix).
- What broke: first run refused to start because other accounts could write
  to `~` — correct behaviour, but the error only appears at session start,
  not in `tirion doctor`. Small local models (1.5B) struggle with the large
  built-in instruction/tool surface; a "small model" mode with a trimmed
  prompt would help local-first users a lot.
- What's missing: a documented minimal config example for llama.cpp in the
  quickstart (the Ollama TOML example exists; llama.cpp needs base_url +
  default_build_base_model spelled out), and a way to cap context/token
  budget per headless run for slow local hardware.

## Omega
- What worked: `createOmega` + `agent()` + `tool()` from omega-core is a
  clean two-agent setup; `chatCompletionsModel` pointed at a local
  OpenAI-compatible endpoint with no API key friction. Role separation
  (read-only Scout vs fixing Clerk) maps naturally to separate agents with
  separate tool sets.
- What broke: with a small local model, tool requests come back as JSON
  text instead of native tool_calls, and the runtime does not surface or
  execute them — we had to parse and honour them ourselves. The RunOutput
  shape (`content` vs `output`) took digging through .d.ts files.
- What's missing: built-in handling/option for text-emitted tool calls from
  small local models, and a minimal local-model cookbook recipe (llama.cpp /
  Ollama) next to the echo-model recipes. A first-class durable checkpoint
  helper for long unattended runs in the SDK surface would also help —
  we rolled our own atomic JSON checkpoint.
