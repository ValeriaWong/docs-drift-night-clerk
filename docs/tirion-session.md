# Tirion session notes

Tirion 0.6.0 (CLI, `--no-app`) with the `llamacpp` provider preset pointed at
a free local llama.cpp server (Qwen2.5-Coder-1.5B-Instruct Q4_K_M, loopback,
no authentication, `TIRION_OFFLINE=1`).

Headless build session: `tirion --mode build --prompt "..."` asked Tirion to
add a focused test for `extractTextToolRequest` and run `npm test`.
Session transcript summary will be appended here when it completes.

Other AI assistance disclosure: the initial scaffold, scanner/fixer/crew
code and this documentation were drafted with Muse (Meta AI) assistance
during the hackathon, then reviewed and extended with Tirion as the primary
coding agent for the build session above. The Omega crew itself runs only
on the free local model.
