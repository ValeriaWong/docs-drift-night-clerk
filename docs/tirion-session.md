# Tirion session notes

Tirion 0.6.0 (CLI, `--no-app`) with the `llamacpp` provider preset pointed at
a free local llama.cpp server (Qwen2.5-Coder-1.5B-Instruct Q4_K_M, loopback,
no authentication, `TIRION_OFFLINE=1`, telemetry off).

## Sessions

1. `sess_7667a113021ce28a` (build, 10m39s, 10,672 in / 82 out tokens, $0.00):
   asked Tirion to add a test for `extractTextToolRequest` and run
   `npm test`. The 1.5B local model emitted the file write as JSON text
   instead of a native tool call, so Tirion executed no tools and no files
   changed. Same small-model behaviour we had to handle in the Omega crew
   (see `extractTextToolRequest` in `src/crew.js`) — reported in our
   hackathon feedback for both tools.
2. `sess_a8a4ae4fc6b41510` (build, 5m11s): simpler prompt (create one file).
   Same outcome: JSON text, no tool calls.
3. Third session with an explicit native-tool-call instruction: result
   appended below when it completes.

## Other AI assistance disclosure

The initial scaffold, scanner/fixer/crew code and documentation were
drafted with Muse (Meta AI) assistance during the hackathon. Tirion was
the coding agent we ran against the repo in the sessions above (free local
model); where its small local model could not drive tool calls, we say so
rather than claiming edits it did not make. The Omega crew itself runs
only on the free local model.
