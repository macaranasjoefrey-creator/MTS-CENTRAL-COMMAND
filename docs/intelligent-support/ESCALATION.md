# Human Support Escalation

## Automatic Escalation Triggers (`lib/mts/support/orchestrator.ts`)

Investigations escalate automatically to human technical support (`escalateInvestigation()`) whenever:

1. Target endpoint is `offline` or cannot be verified within organization ownership boundaries (`unidentified_manual_triage`).
2. Issue category requires manual identity/hardware intervention (`Account and Access Problems`, `Hardware Issues`, `Other Technical Issues`).
3. Policy Engine rejects a module or an administrator selects `Reject & Escalate`.
4. Remediation execution fails or `evaluatePostExecutionVerification()` returns anything other than `VERIFIED_SUCCESS`.

## Handoff Artifacts

Each escalation creates an `EscalationRecord` containing `zendeskTicketId`, `assignedTechnician`, `reason`, `handoffSummary` (classification, diagnostic findings, AI assessment), and `remainingIssues`, writes a private internal note to Zendesk, records a deduplicated `incident_escalated` customer notification, and keeps the Zendesk ticket open (`escalated`).
