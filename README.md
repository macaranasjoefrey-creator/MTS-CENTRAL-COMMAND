# MTS Agent Ecosystem

**Install Once. Configure Centrally. Diagnose Automatically. Resolve Intelligently. Escalate When Necessary.**

MTS Agent is a centralized Windows automation and intelligent IT support platform engineered to complement existing Microsoft, ConnectWise, and Zendesk workflows.

## Architecture Overview

- **Central Command Web & Control Plane (`app/`, `components/mts/`, `lib/mts/`):** Next.js 15 + React 19 + TypeScript administration console and versioned REST API (`/api/v1/*`) implementing organization/facility isolation, single-use device enrollment tokens, Risk Level 1–4 policy enforcement, approval queues, and audit logging.
- **Intelligent Diagnostic Engine (`app/api/v1/diagnostics/analyze/route.ts`):** Server-side diagnostic proposal analyzer using Gemini (`@google/genai`) with strict policy-gate enforcement. AI proposals can never bypass Risk Level validation or execute autonomously.
- **Windows Endpoint Agent Foundation (`src/MTS.Agent.*`):** Modular C# / `.NET 10` architecture separating Windows Service execution (`MTS.Agent.Service`), DPAPI/certificate device identity (`MTS.Agent.Security`), shared contracts (`MTS.Agent.Core`), and WinUI 3 operator tray/status UI (`MTS.Agent.Windows`).
- **Database Schema (`infrastructure/database/migrations/0001_sprint1_foundation.sql`):** PostgreSQL schema enforcing multi-tenant organization isolation, device identity, module registry, task lifecycle, and immutable audit history.

## Local Development & Verification

```bash
npm install
npm run dev       # Starts Central Command on http://localhost:3000
npm run build     # Type-checks and builds production Next.js bundle
npm run lint      # Runs ESLint across TypeScript/React sources
npm test          # Executes automated unit & policy gate tests
```

## Documentation Index

- `PROJECT_STATUS.md` — Current sprint progress, verification ledger, and blockers
- `SECURITY.md` — Device identity, execution security, Risk Levels 1–4, and AI execution boundary
- `docs/architecture/SPRINT1_ASSESSMENT.md` — Full Phase 1 & 2 repository, compatibility, database, API, and risk assessment
- `infrastructure/database/migrations/0001_sprint1_foundation.sql` — Initial PostgreSQL schema
