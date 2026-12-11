# OpenCode Operations Guide

## Daily Operational Checks

1. Inspect provider health in Central Command **Diagnostics -> AI Runtime Providers** (or `GET /api/v1/diagnostics/providers`).
2. Review AI reasoning correlation logs (`/.data/mts-ai-reasoning.log.jsonl`) separately from administrative task audit logs (`Audit Log`).
3. Confirm human approval queue (`Automation -> Pending Approval`) has no stale Risk Level 3/4 AI proposals awaiting sign-off.

## Graceful Degradation Behavior

- **OpenCode Offline:** Central Command automatically fails over to `ollama-local` or `gemini-hosted` when `providerPreference=auto`. Deterministic MTS automation continues uninterrupted.
- **All AI Providers Offline:** Diagnostics returns HTTP `503` with explicit provider probe details; no synthetic or fake diagnostic conclusions are generated.
- **Policy Violation / Malformed AI Output:** Rejected immediately by `diagnosticContractSchema` or `evaluateExecutionPolicy()` and logged with correlation ID.
