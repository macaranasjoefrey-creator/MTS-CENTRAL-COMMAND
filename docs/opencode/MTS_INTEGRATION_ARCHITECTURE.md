# MTS Integration Architecture (Canonical Pipeline)

```
                  MTS CENTRAL COMMAND
                          |
                  ASP.NET CORE API
                          |
                  MTS AI ADAPTER
                          |
                LOCAL OPENCODE RUNTIME
                          |
                    CONFIGURABLE AI
                          |
                STRUCTURED AI RESPONSE
                          |
                          v
                 MTS POLICY ENGINE
                          |
                 AUTHORIZATION CHECK
                          |
                          v
                MTS EXECUTION SERVICE
                          |
                  WINDOWS POWERSHELL
                   AND NATIVE APIs
                          |
                          v
                  VERIFICATION ENGINE
                          |
                          v
                  CENTRAL COMMAND
                          |
                          v
                    ZENDESK
```

## Stage Responsibilities & Trust Boundaries

1. **MTS Central Command -> ASP.NET Core API:** Authenticated administrative console and endpoint telemetry plane (`src/MTS.CentralCommand.API/`, mirrored in `/api/v1/*` during Linux container development).
2. **MTS AI Adapter -> Local OpenCode Runtime -> Configurable AI:** Server-side reasoning layer (`lib/mts/ai/adapter.ts`, `MtsAiAdapterService.cs`) communicating with localhost OpenCode (`127.0.0.1:4096`) and configured models (`Ollama` / `Gemini`). Client endpoints never connect directly to OpenCode.
3. **Structured AI Response -> MTS Policy Engine (Authorization Check):** `diagnosticContractSchema` validates the JSON contract; `evaluateExecutionPolicy()` verifies organization/facility scope, approved module ID, recovery procedure availability, and Risk Level 1–4 approval rules.
4. **MTS Execution Service -> Windows PowerShell & Native APIs:** `MTS.Agent.Service` + `MTS.Agent.Automation` execute only policy-authorized modules using least privilege, timeouts, and rollback snapshots.
5. **Verification Engine -> Central Command -> Zendesk:** `VerificationEngine` confirms post-remediation health, reports results back to Central Command, and `ZendeskTicketService` idempotently creates, updates, resolves, or escalates the correlated Zendesk incident ticket.
