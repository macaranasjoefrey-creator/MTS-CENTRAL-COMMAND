# Deployment & Environment Guide

## Local Development Runtime (Active)

1. Install dependencies: `npm install`
2. Run test suite: `npm test`
3. Build production bundle: `npm run build`
4. Start Next.js server on port `3000`: `npm run start`

## Environment Variables (`.env.example`)

- `GEMINI_API_KEY`: Server-side Gemini API secret for hosted fallback diagnostics.
- `OPENCODE_SERVER_URL`: Local OpenCode endpoint (`http://127.0.0.1:4096`).
- `OLLAMA_BASE_URL` & `OLLAMA_DEFAULT_MODEL`: Local Ollama endpoint (`http://127.0.0.1:11434`).
- `ZENDESK_SUBDOMAIN`, `ZENDESK_EMAIL`, `ZENDESK_API_TOKEN`: Optional live Zendesk API v2 credentials (uses local idempotent dev ledger when unset).
- `ZENDESK_WEBHOOK_SECRET`: Optional HMAC-SHA256 secret for `/api/v1/zendesk/webhook`.

## Database Migration

Apply `infrastructure/database/migrations/0002_intelligent_support.sql` (after `0001_initial_schema.sql`) when provisioning PostgreSQL in staging/production. In this container host, `psql` and `.NET 10 SDK` are not installed, so PostgreSQL migration execution and C# Windows Agent compilation were not run here.
