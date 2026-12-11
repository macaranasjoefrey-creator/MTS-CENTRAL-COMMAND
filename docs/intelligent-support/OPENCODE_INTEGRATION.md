# OpenCode AI Integration

## Proposal-Only Intelligent Reasoning (`lib/mts/ai/adapter.ts`)

- **Provider Routing:** `runDiagnosticWithAdapter()` probes `opencode-server` (`127.0.0.1:4096`), `ollama-local` (`127.0.0.1:11434`), and `gemini-hosted` (via server-side `GEMINI_API_KEY`).
- **Security Boundaries (`opencode.json`):** `share: "disabled"`, `automations: false`, `external_directory: "deny"`, and `bash: "deny"` inside the `mts-diagnostic` agent profile.
- **Strict JSON Contract (`lib/mts/ai/contract.ts`):** Every response must match `diagnosticContractSchema` (diagnosis, evidence, remediation module ID, sanitized parameters, verification method, recovery procedure, confidence). Shell metacharacters in parameters (`&&`, `;`, `powershell -EncodedCommand`, etc.) are rejected (`UNSAFE_PARAMETERS`).
- **Deterministic Fallback:** When all AI providers are unreachable or `simulateAiUnavailable` is set, `orchestrator.ts` sets `aiAnalysisStatus: 'unavailable_deterministic_fallback'` and continues safely using deterministic classification rules.
