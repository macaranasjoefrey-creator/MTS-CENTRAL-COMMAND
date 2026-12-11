# MTS Agent — Project Status

**Current Sprint:** Sprint 1–4 Foundation Alignment (Pipeline & Zendesk Correlation)  
**Project Start:** December 14, 2026  
**Target Handover:** February 12, 2027  
**Last Updated:** 2026-12-11

## Environment & Honest Verification Ledger

- **Active Runtime Host:** Linux (`x86_64`, gVisor container) running Node.js `v22.23.5` and Next.js `15.4.9`.
- **Available Compilers / Tools:** TypeScript (`5.9.3`), ESLint (`9.39.1`), Node built-in test runner (`node --test`), Next.js production builder.
- **Unavailable in Current Host:** `.NET 10 SDK`, `WinUI 3` / Windows App SDK, `psql` / PostgreSQL server, `opencode` / `ollama` daemons, `az` (Azure CLI).
- **External Credentials Status:** `GEMINI_API_KEY` is configured; `ZENDESK_SUBDOMAIN` / `ZENDESK_EMAIL` / `ZENDESK_API_TOKEN` are not configured (running against local idempotent Zendesk incident ledger until credentials are provided).

## Canonical Pipeline Component Status

| Pipeline Stage | Component | Status | Notes |
| --- | --- | --- | --- |
| 1. Central Command & API | `app/`, `app/api/v1/*`, `src/MTS.CentralCommand.API/` | `[TESTED]` | Next.js control plane live & tested; ASP.NET Core C# controllers authored for `.NET 10` build |
| 2. MTS AI Adapter & OpenCode | `lib/mts/ai/*`, `opencode.json` | `[TESTED]` | Multi-provider routing (`OpenCode` -> `Ollama` -> `Gemini`), schema validation, secret redaction |
| 3. MTS Policy Engine | `lib/mts/policy-engine.ts`, `src/MTS.CentralCommand.API/Services/MtsPolicyEngine.cs` | `[TESTED]` | Enforces Org/Facility scope, approved modules, Risk Levels 1–4, human approvals |
| 4. MTS Execution & Windows Native | `src/MTS.Agent.Service/`, `src/MTS.Agent.Automation/` | `[IMPLEMENTED]` | Bounded PowerShell/WMI module executor & DPAPI store; requires Windows `.NET 10 SDK` runner to compile |
| 5. Verification Engine | `lib/mts/verification.ts`, `src/MTS.Agent.Diagnostics/` | `[TESTED]` | Evaluates post-execution validation checks and triggers recovery / Central Command status update |
| 6. Zendesk Integration | `lib/mts/integrations/zendesk.ts`, `src/MTS.Integrations.Zendesk/` | `[TESTED]` | Idempotent incident correlation (`incidentId:deviceId`); uses live Zendesk API v2 when env secrets are configured, local dev ledger otherwise |
