# OpenCode & Canonical Pipeline Integration Test Results

**Test Run Date:** 2026-12-11  
**Host:** Linux `4.19.0-gvisor` (`Node v22.23.5`)

## Automated Verification Executed

| Check | Command | Outcome | Notes |
| --- | --- | --- | --- |
| `opencode.json` Schema & Security Policy | `node scripts/opencode/validate-config.mjs` | **PASS** | Verified `$schema`, `share: "disabled"`, `edit: deny`, `external_directory: deny`, `mts-diagnostic` `bash: deny`, zero secrets |
| MTS Foundation & Policy Engine Suite | `npm test` (`tests/mts-foundation.test.ts`) | **PASS (5/5)** | Cross-org isolation, Risk Level 3/4 gating, unknown module rejection, single-use token replay block, RBAC approvals |
| OpenCode, Pipeline & Zendesk Correlation Suite | `npm test` (`tests/opencode-integration.test.ts`) | **PASS (6/6)** | Config boundaries, secret redaction, malformed JSON rejection, shell injection rejection, OpenCode -> Ollama failover, Verification -> Zendesk idempotent correlation |
| Next.js Production Build | `npm run build` | **PASS** | Full TypeScript & App Router compilation |
| ESLint Static Analysis | `npm run lint` | **PASS** | Zero lint errors or warnings |

## Live Provider & External Integration Status (Current Host)

- `opencode-server` (`http://127.0.0.1:4096/global/health`): **Offline** (requires authorized Windows workstation setup)
- `ollama-local` (`http://127.0.0.1:11434/api/tags`): **Offline** (requires >=8 GiB RAM / workstation setup)
- `gemini-hosted` (`@google/genai`, `gemini-4-hydrogen`): **Ready** (`GEMINI_API_KEY` configured in server environment)
- `zendesk-integration` (`lib/mts/integrations/zendesk.ts`): **Local Dev Ledger** (idempotent correlation verified; configure `ZENDESK_SUBDOMAIN`, `ZENDESK_EMAIL`, `ZENDESK_API_TOKEN` for live Zendesk API v2 calls)
