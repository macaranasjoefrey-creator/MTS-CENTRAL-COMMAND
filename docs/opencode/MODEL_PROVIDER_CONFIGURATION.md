# Model Provider Configuration

## Multi-Provider Abstraction

MTS Agent never couples diagnostic reasoning to a single LLM vendor. `lib/mts/ai/providers.ts` implements a unified `AiProviderAdapter` interface across three runtime tiers:

1. **OpenCode Server (`OPENCODE_SERVER_URL`, default `http://127.0.0.1:4096`)** — Primary local agent runtime using `opencode.json` provider bindings.
2. **Ollama Direct (`OLLAMA_BASE_URL`, default `http://127.0.0.1:11434`)** — Direct OpenAI-compatible/Ollama JSON inference endpoint when `opencode serve` is offline.
3. **Hosted Gemini (`GEMINI_API_KEY`, model `gemini-4-hydrogen`)** — Approved cloud fallback via server-side `@google/genai` SDK with strict JSON schema output.

## Candidate Local Models Evaluated

| Model | Context | Tool Support | Min RAM / VRAM | Role in MTS |
| --- | --- | --- | --- | --- |
| `qwen2.5:7b-instruct` | 32K | Yes | 8 GiB | Primary local Windows log & JSON diagnostic model |
| `llama3.1:8b` | 32K | Yes | 8 GiB | Secondary local general diagnostic model |
| `gemini-4-hydrogen` | Large | Yes (Native Schema) | Hosted | Approved cloud fallback when workstation has no GPU/low RAM |

## Secret Handling

API keys are never placed in `opencode.json` or source files. `opencode.json` references `{env:GEMINI_API_KEY}` or `env: ["GEMINI_API_KEY"]`, and server code reads `process.env.GEMINI_API_KEY` exclusively on the server side.
