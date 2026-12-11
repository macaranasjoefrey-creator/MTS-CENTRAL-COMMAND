# MTS Intelligent Support Automation — Architecture

## 1. End-to-End Orchestration Pipeline

MTS Intelligent Support Automation integrates customer ticket intake, Zendesk correlation, MTS Central Command orchestration, endpoint diagnostics, OpenCode AI reasoning, Policy Engine gating, controlled execution, independent post-execution verification, and human escalation into a single auditable pipeline:

```text
MTS Customer Portal / Zendesk Webhook
   │
   ▼
[POST /api/v1/support/intake] or [POST /api/v1/zendesk/webhook]
   │  (Zod schema validation + optional HMAC-SHA256 verification + webhookEventId dedup)
   ▼
Support Orchestrator (lib/mts/support/orchestrator.ts)
   ├─► 1. Deterministic Classifier (lib/mts/support/classifier.ts)
   ├─► 2. Backend Device Identifier (lib/mts/support/device-identifier.ts)
   ├─► 3. Zendesk Ticket Association (lib/mts/support/notifications.ts)
   ├─► 4. MTS Agent Diagnostic Suite (lib/mts/support/diagnostics-runner.ts)
   ├─► 5. OpenCode AI Adapter (lib/mts/ai/adapter.ts) [fallback if AI unavailable]
   ├─► 6. MTS Policy Validation Engine (lib/mts/policy-engine.ts)
   │       ├── Denied / Human Review ──► Escalation + Unresolved Zendesk Ticket
   │       ├── Risk Level 3 / 4 ──────► awaiting_approval (Admin Authorization Required)
   │       └── Risk Level 1 / 2 ──────► MTS Execution Service
   ├─► 7. Independent Verification Engine (lib/mts/verification.ts)
   │       ├── VERIFIED_SUCCESS ──────► Zendesk 'solved' + Customer Notification
   │       └── FAILED / UNAVAILABLE ──► Escalation + Zendesk 'escalated'
   └─► 8. Central Command UI (9 Intelligent Support views)
```

## 2. Boundary Responsibilities

- **Zendesk** remains the system of record for external ticket lifecycle and customer support SLA tracking.
- **MTS Central Command** coordinates diagnostic state, OpenCode AI reasoning proposals, policy approvals, task execution, verification outcomes, and sync queues.
- **OpenCode AI Runtime** acts strictly as a read-only reasoning advisor (`proposals only`) validated by `validateStructuredAiResponse()`.
- **MTS Policy Engine** is the non-bypassable security gate enforcing tenant isolation, approved module allowlists, and administrator authorization for Risk Levels 3 and 4.
