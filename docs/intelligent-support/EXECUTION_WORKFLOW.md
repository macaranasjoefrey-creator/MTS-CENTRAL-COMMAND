# Remediation Execution Workflow

## Controlled Execution Path

1. Policy-approved tasks (`APPROVED` or administrator-approved `awaiting_approval` investigations) transition into `remediating` and link an `AutomationTask` (`linkedTaskId`) in `state.tasks`.
2. Every module includes explicit preconditions, timeout ceilings (`timeoutSeconds`), privilege boundaries (`LocalService` vs `SYSTEM`), and documented recovery procedures (`recoveryProcedure`).
3. Customer notifications (`remediation_initiated`) are recorded idempotently before execution completion.
4. No arbitrary shell strings are ever dispatched; only approved named modules and sanitized key-value parameters are stored.
