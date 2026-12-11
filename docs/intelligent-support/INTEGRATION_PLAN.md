# Integration Plan

## Integration Strategy Without Rebuilding Existing Systems

1. **MTS Customer Portal Integration (`POST /api/v1/support/intake`)**
   - Uses a strict Zod intake schema accepting `organizationId`, `facilityId`, `customerId`, `customerName`, `customerEmail`, `subject`, `description`, `reportedCategory` (10 standard categories), optional `selectedDeviceId` / `hostnameHint`, and `attachments`.
   - Central Command includes a built-in operator **Test Customer Request Intake** modal on Support Overview & Investigation Queue to exercise this intake contract without creating a redundant portal app.

2. **Zendesk Bidirectional Integration (`POST /api/v1/zendesk/webhook` + `syncInvestigationToZendesk`)**
   - Inbound Zendesk ticket webhooks are validated via `x-zendesk-webhook-signature` (HMAC-SHA256 using `crypto.timingSafeEqual` when `ZENDESK_WEBHOOK_SECRET` is set) and deduplicated by `webhookEventId`.
   - Outbound updates operate against live Zendesk API v2 when `ZENDESK_SUBDOMAIN`, `ZENDESK_EMAIL`, and `ZENDESK_API_TOKEN` are configured, or fall back cleanly to the idempotent local dev ledger (`local-dev-ledger`) with queued retry (`zendesk_sync_queue`) on transient outages.

3. **Database Persistence Plan (`infrastructure/database/migrations/0002_intelligent_support.sql`)**
   - Defines 12 normalized PostgreSQL tables (`support_requests`, `zendesk_tickets`, `diagnostic_sessions`, `diagnostic_findings`, `ai_analysis_records`, `remediation_proposals`, `approval_requests`, `execution_results`, `verification_results`, `escalation_records`, `customer_notifications`, `zendesk_sync_queue`).
   - Current Next.js local runtime persists atomically to `.data/mts-dev-store.json` (with in-memory fallback) until a PostgreSQL host is provisioned.
