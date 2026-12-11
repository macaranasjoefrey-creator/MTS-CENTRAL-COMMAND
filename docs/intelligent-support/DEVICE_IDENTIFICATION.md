# Device Identification & Tenant Isolation

## Backend Ownership Enforcement (`lib/mts/support/device-identifier.ts`)

Customer-supplied device references are never trusted blindly across tenants or facilities:

1. **Tenant Filtering:** Queries enrolled endpoints scoped strictly to `organizationId`.
2. **Lookup Priority:**
   - Explicit `selectedDeviceId`: verified against `organizationId` (and `facilityId` if supplied). Any cross-organization or cross-facility mismatch returns `unidentified_manual_triage` and blocks automated dispatch.
   - `hostnameHint`: case-insensitive match within `organizationId`.
   - `customerEmail` fallback: matches only when uniquely bound to a single `primaryUserEmail` in the organization.
3. **Connectivity Gate:**
   - If the matched endpoint has `connectionStatus === 'offline'`, `identifyAuthorizedDevice()` returns `device_offline`.
   - The orchestrator automatically escalates offline or unidentified endpoints to human technical support without queuing unsafe endpoint commands.
