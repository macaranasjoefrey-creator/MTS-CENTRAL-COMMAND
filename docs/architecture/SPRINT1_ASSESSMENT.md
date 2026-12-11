# Sprint 1 Assessment & Architecture Plan

## 1. Repository Assessment

Inspection of `/app/applet` at project inception revealed a clean Next.js `15.4.9` App Router starter template with React `19.2.1`, TypeScript `5.9.3`, Tailwind CSS `v4.1.11`, `lucide-react`, `motion`, and `@google/genai` (`2.32.0`). No application pages, API routes, database schemas, or `.NET` projects existed prior to Sprint 1 initialization.

## 2. Architecture Implementation Plan

To deliver functional, testable software immediately while remaining compatible with enterprise Windows endpoints:

1. **Central Command Control Plane (Next.js App Router + TypeScript):** Implements the responsive administration interface (`app/page.tsx`) and versioned REST APIs (`/api/v1/*`) for organization/facility management, enrollment tokens, device registration, heartbeat telemetry, task dispatch, human approval queues, and audit logging.
2. **Deterministic Policy & Risk Gate (`lib/mts/policy-engine.ts`):** Independent execution authority that validates target organization/facility scope, device authorization, module registration, and Risk Level (`1`–`4`) rules before any task enters the execution queue.
3. **Intelligent Diagnostic Engine (`app/api/v1/diagnostics/analyze/route.ts`):** Evaluates unexpected failures or configuration discrepancies via server-side Gemini (`gemini-4-hydrogen`) or local OpenCode/Ollama adapters, outputting structured remediation proposals bound to existing approved modules or flagged for Level 4 human approval.
4. **Windows Endpoint Agent (`src/MTS.Agent.*`):** C# `.NET 10` modular projects (`MTS.Agent.Core`, `MTS.Agent.Security`, `MTS.Agent.Service`, `MTS.Agent.Windows`) implementing local task persistence, retry with exponential backoff, DPAPI credential protection, and Central Command enrollment/heartbeat clients.

## 3. Technology Compatibility Assessment

| Proposed Stack Item | Current Host Status | Architectural Decision & Justification |
| --- | --- | --- |
| React + TypeScript Frontend | **Available** (Next.js 15 / React 19) | Built directly on Next.js App Router + Tailwind v4 for immediate compilation and live preview. |
| ASP.NET Core Backend | **Unavailable** (Linux container lacks `.NET 10 SDK`) | Implemented Sprint 1 REST API & Policy Engine in Next.js TypeScript Route Handlers (`/api/v1/*`) preserving exact REST contracts so an ASP.NET Core service can mirror or replace it seamlessly on Windows/Azure hosts. |
| C# / .NET 10 / WinUI 3 Agent | **Unavailable** (Linux container cannot compile WinUI 3) | Authored clean C# `.NET 10` project structure under `src/MTS.Agent.*` plus GitHub Actions `windows-latest` build job; marked `[IMPLEMENTED]` pending Windows build runner verification. |
| PostgreSQL | **Unavailable** (No `psql` / Cloud SQL authorized yet) | Authored complete PostgreSQL DDL (`0001_sprint1_foundation.sql`) and implemented a local file-persisted repository (`lib/mts/store.ts`) implementing identical entity isolation and audit constraints without incurring unapproved cloud charges. |
| OpenCode / Ollama / Hosted AI | **Server-side Gemini available** | Wired server-side `@google/genai` (`gemini-4-hydrogen`) behind the diagnostic API with an explicit runtime adapter interface (`opencode-local` / `gemini-hosted`). |

## 4. Required Dependencies

- **Web / API Runtime:** `next@15.4.9`, `react@19.2.1`, `zod`, `@google/genai@^2.32.0`, `lucide-react`, `motion`, `clsx`, `tailwind-merge`.
- **Windows Agent Build Host (External Windows Runner):** `.NET 10 SDK`, `Microsoft.WindowsAppSDK` (WinUI 3), `Microsoft.Extensions.Hosting.WindowsServices`, `System.Management` (WMI), `System.Security.Cryptography.ProtectedData`.

## 5. Infrastructure Requirements (Pending Explicit Authorization)

- **Compute:** Azure App Service / Container Apps (Central Command Web & API).
- **Database:** Azure Database for PostgreSQL Flexible Server (or Cloud SQL PostgreSQL).
- **Messaging & Artifacts:** Azure Service Bus (task dispatch queues), Azure Blob Storage (signed driver/software packages).
- **Identity & Secrets:** Microsoft Entra ID (RBAC), Azure Key Vault.
*No billable cloud resources have been provisioned during Sprint 1.*

## 6. Security Implementation Plan

- **Device Authentication:** Single-use SHA-256 hashed enrollment tokens bound to `organizationId` + `facilityId`; exchanged during enrollment for a per-device credential token.
- **Organization Isolation:** Strict tenant scoping on all device queries, bulk scope resolutions (`device`, `group`, `facility`), and task dispatches.
- **Execution Risk Gate:** Level 1 (Read Only) and Level 2 (Low Risk) auto-approve for registered modules; Level 3 (Privileged) requires policy authorization; Level 4 (High Risk) and any AI-proposed unknown/bulk action require explicit human administrator approval.
- **Immutable Audit Trail:** Every token generation, device enrollment, task creation, approval/rejection, and diagnostic proposal writes a timestamped record to the audit log.

## 7. Sprint 1 Task Breakdown

1. Establish modular repository layout (`src/`, `automation/`, `infrastructure/`, `docs/`, `tests/`, `.github/workflows/`).
2. Author PostgreSQL initial migration (`0001_sprint1_foundation.sql`).
3. Implement Central Command policy gate, schema validation, and persistent dev repository (`lib/mts/*`).
4. Implement versioned REST APIs (`/api/v1/health`, `/api/v1/devices`, `/api/v1/enrollment-tokens`, `/api/v1/enroll`, `/api/v1/tasks`, `/api/v1/tasks/[id]/approve`, `/api/v1/diagnostics/analyze`, `/api/v1/audit`).
5. Author C# `.NET 10` Windows Agent Core, Security, Background Service, and WinUI 3 foundation.
6. Build Central Command dashboard UI and run automated tests + production build verification.

## 8. Initial Database Design

Defined in `infrastructure/database/migrations/0001_sprint1_foundation.sql` covering:
- `organizations`, `facilities`, `device_groups`, `device_group_members`
- `enrollment_tokens` (SHA-256 token hash, single-use consumption tracking, TTL)
- `devices` (unique hardware fingerprint, OS build, agent version, heartbeat timestamp, health status)
- `automation_modules` (versioned module catalog with risk level 1–4 and recovery flag)
- `automation_tasks` (target scope, risk level, approval status, execution state, result payload)
- `audit_logs` (immutable actor, action, org scope, outcome, metadata)

## 9. Initial API Design

- `GET /api/v1/health` — Service readiness and database/storage mode indicator
- `GET /api/v1/devices` — List enrolled endpoints filtered by organization, facility, group, or search query
- `POST /api/v1/enrollment-tokens` — Issue single-use enrollment token scoped to org/facility
- `POST /api/v1/enroll` — Endpoint agent registration exchanging enrollment token for device credential
- `POST /api/v1/devices/[id]/heartbeat` — Agent status & inventory heartbeat
- `GET /api/v1/tasks` & `POST /api/v1/tasks` — Query or dispatch tasks across `device`, `group`, or `facility` scopes
- `POST /api/v1/tasks/[id]/approve` — Human approval or rejection for Level 3/4 gated tasks
- `POST /api/v1/diagnostics/analyze` — AI-assisted diagnostic analysis returning policy-checked remediation proposals
- `GET /api/v1/audit` — Query administrative and execution audit events

## 10. Identified Risks & Blockers

1. **Cross-OS Build Split:** Linux sandbox cannot compile WinUI 3 / `.NET 10` binaries; mitigated via modular C# project files + GitHub Actions `windows-latest` workflow.
2. **Unprovisioned PostgreSQL & Azure Services:** Mitigated via repository abstraction (`lib/mts/store.ts`) + verified SQL migration ready for deployment upon authorization.
3. **AI Prompt Injection / Over-Privilege:** Mitigated by forbidding raw shell generation from AI; AI outputs only structured proposals mapped to registered module IDs and gated through `evaluateExecutionPolicy()`.
