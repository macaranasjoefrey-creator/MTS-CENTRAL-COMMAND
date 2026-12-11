# MTS Policy Engine

## Non-Bypassable Execution Gate (`lib/mts/policy-engine.ts`)

Every remediation action—whether proposed by OpenCode AI or triggered by deterministic classification—must pass `evaluateExecutionPolicy()`:

1. **Tenant & Scope Validation:** Ensures target device/group/facility belongs to the caller's `organizationId`.
2. **Module Allowlist:** Only pre-registered modules with `isApproved: true` and `hasRecoveryProcedure: true` are permitted. Unknown or disabled modules are rejected (`REJECTED`) and escalated.
3. **Risk-Based Authorization:**
   - **Risk Level 1 & 2 (Read-only / Low-risk):** Auto-approved (`APPROVED`) for single-device scope (`mod.diagnostics.*`, `mod.inventory.collect`, `mod.remediate.spooler-reset`).
   - **Risk Level 3 & 4 (Privileged / Bulk / Registry):** Always gated to `AWAITING_APPROVAL` (`pending_approval`). Only an operator with `actorRole === 'admin'` can approve or reject via `/api/v1/support/investigations/[id]/advance`. Technicians and viewers receive HTTP `403`.
