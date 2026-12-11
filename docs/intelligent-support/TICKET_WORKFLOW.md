# Ticket Workflow & Deterministic Classification

## 1. Supported Issue Categories (10 Categories)

`lib/mts/support/classifier.ts` deterministically classifies incoming requests across all 10 categories:

1. `Computer Problems` → `mod.diagnostics.computer`
2. `Printer Problems` → `mod.remediate.spooler-reset` or `mod.printers.provision-driver` (Level 3)
3. `Internet and Network Issues` → `mod.diagnostics.network`
4. `Microsoft 365` → `mod.software.m365-onedrive` (Level 3)
5. `Email Problems` → `mod.software.m365-onedrive` (Level 3)
6. `Software Installation` → `mod.inventory.collect` + signed package verification
7. `Hardware Issues` → Read-only `mod.diagnostics.computer` + mandatory human escalation
8. `Account and Access Problems` → Immediate technician triage (no unverified password/MFA automation)
9. `Configuration Requests` → `mod.system.registry-baseline` (Level 4 admin-gated)
10. `Other Technical Issues` → Safe technician triage without fabricated automation

## 2. Investigation State Machine

`new_ticket` → `classifying` → `device_identifying` → `diagnosing` → `ai_analyzing` → `awaiting_approval` (if Level 3/4) → `remediating` → `verifying` → `resolved` | `escalated`.
