# Security Controls & Boundaries

1. **Webhook Signature Verification:** `/api/v1/zendesk/webhook` verifies `x-zendesk-webhook-signature` HMAC-SHA256 digests using `crypto.timingSafeEqual` whenever `ZENDESK_WEBHOOK_SECRET` is configured, and deduplicates `webhookEventId` replays.
2. **Input Schema Validation:** All intake and operator action endpoints validate payloads strictly with `zod` and return structured `400` responses on malformed input.
3. **Tenant & Device Ownership Enforcement:** `identifyAuthorizedDevice()` and `evaluateExecutionPolicy()` block cross-organization and cross-facility device targeting.
4. **Role-Based Authorization:** Only `actorRole === 'admin'` can approve, reject, or fail remediation in `/api/v1/support/investigations/[id]/advance` (technicians and viewers receive `403`).
5. **Internal vs. Customer Comment Separation:** `syncInvestigationToZendesk()` separates private technician `internalNotes` from public `customerComments`.
6. **Secret Redaction & Env Isolation:** API keys (`GEMINI_API_KEY`, `ZENDESK_API_TOKEN`, `ZENDESK_WEBHOOK_SECRET`) remain strictly server-side in `process.env`; diagnostic text passes through `sanitizeDiagnosticText()`.
