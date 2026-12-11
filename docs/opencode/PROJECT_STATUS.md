# OpenCode Integration — Project Status

**Last Updated:** 2026-12-11  
**Target Environment:** Designated MTS Development Workstation (Local PoC) + Central Command Control Plane

## Milestone Status

| Phase / Deliverable | Status | Notes |
| --- | --- | --- |
| Phase 0: Host & Environment Inspection | `[TESTED]` | Verified Linux `4.19.0-gvisor`, `4.0 GiB` RAM, no GPU, `opencode`/`ollama` absent, `GEMINI_API_KEY` present |
| Phase 1: `opencode.json` Official Schema Configuration | `[TESTED]` | Validated against `https://opencode.ai/config.json` with restrictive `mts-diagnostic` permissions |
| Phase 2: Multi-Provider Abstraction (`OpenCode`, `Ollama`, `Gemini`) | `[TESTED]` | Implemented in `lib/mts/ai/providers.ts` with live health probing and latency measurement |
| Phase 3: MTS AI Adapter & Correlation Logging | `[TESTED]` | Implemented in `lib/mts/ai/adapter.ts` & `lib/mts/ai/logger.ts` with log sanitization & bounded retry |
| Phase 4: Structured Diagnostic Contract (`diagnosticContractSchema`) | `[TESTED]` | Zod validation + shell injection guard in `lib/mts/ai/contract.ts` |
| Phase 5: Independent Policy Gate Enforcement | `[TESTED]` | Verified unauthorized AI modules & Level 3/4 actions cannot auto-execute |
| Phase 6: C# `MTS.Agent.AI` Client Contract | `[IMPLEMENTED]` | Authored in `src/MTS.Agent.AI/`; requires Windows `.NET 10 SDK` runner to compile |
| Phase 7: Local OpenCode & Ollama Workstation Install | `[BLOCKED]` | Requires Windows/local workstation with >=8 GiB RAM and operator authorization to run `scripts/opencode/install-workstation.ps1` |
