# MTS Agent Security Architecture

## Core Security Mandates

1. **Zero Unrestricted AI Execution:** AI diagnostic proposals are strictly advisory. Every remediation action must map to an approved module ID and pass through `evaluateExecutionPolicy()` in `lib/mts/policy-engine.ts` before queuing.
2. **Multi-Organization & Facility Isolation:** Every device, enrollment token, automation task, and audit log entry is bound to an `organizationId` and `facilityId`. Cross-organization targeting is rejected at the API and policy layers.
3. **Enrollment Token Hygiene:** Enrollment tokens are generated with cryptographic randomness (`crypto.randomBytes`), stored only as SHA-256 hashes, scoped to a single organization/facility, and invalidated upon use or expiration.
4. **Device Identity:** Enrolled Windows endpoints receive a unique `deviceId` and per-device secret/credential token stored securely on the workstation (Windows DPAPI / machine certificate in `MTS.Agent.Security`).

## Automation Risk Classification

| Level | Classification | Execution Policy | Examples |
| --- | --- | --- | --- |
| Level 1 | Read Only | Auto-approved within authorized scope | Hardware inventory, software inventory, diagnostic collection |
| Level 2 | Low Risk | Auto-approved for pre-registered modules | Configuration inspection, non-disruptive health checks |
| Level 3 | Privileged | Requires explicit policy authorization and elevated service context | Printer provisioning, approved driver or software deployment |
| Level 4 | High Risk | Mandatory human administrator approval before dispatch | Bulk facility changes, security-sensitive modifications, unapproved remediation |

## Secret Management

- Server-side AI credentials (`GEMINI_API_KEY`) are read strictly via `process.env` in Next.js Route Handlers and never exposed to client bundles.
- Production deployments must source database, Entra ID, Zendesk, ConnectWise, and storage credentials from Azure Key Vault.
