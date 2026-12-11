# Intelligent Diagnostic Workflow

MTS executes a seven-stage lifecycle so AI assists troubleshooting without weakening deterministic safety:

1. **DETECT:** Deterministic endpoint checks or operator reports flag an unexpected condition (e.g., stalled print spooler, driver mismatch, configuration drift).
2. **DIAGNOSE:** Central Command invokes `MtsAiAdapter` with sanitized Windows Event Logs, device metadata, and the approved MTS module catalog.
3. **PLAN:** The configured AI provider (`OpenCode`, `Ollama`, or `Gemini`) emits a structured JSON proposal compliant with `diagnosticContractSchema`.
4. **AUTHORIZE:** `evaluateExecutionPolicy()` verifies organization scope, facility scope, approved module ID, recovery procedure presence, and Risk Level (`1`–`4`) approval requirements.
5. **EXECUTE:** Only approved tasks enter the MTS execution queue for the Windows Background Service (`MTS.Agent.Service`).
6. **VERIFY:** Post-execution validation confirms the target service/printer/configuration matches expected healthy state.
7. **REPORT:** Results and correlation IDs update Central Command task history and audit logs (and Zendesk escalation in Sprints 4–5).
