# Independent Verification Engine

## Verification Outcomes (`lib/mts/verification.ts`)

Exit code `0` from an execution task never closes a support ticket by itself. `evaluatePostExecutionVerification()` independently evaluates endpoint state and returns one of four outcomes:

- **`VERIFIED_SUCCESS`**: Endpoint online, execution telemetry succeeded, and domain post-checks passed (e.g., `Get-Service Spooler -> Running; queue depth == 0` and port reachability). Only this outcome marks the investigation `resolved` and transitions the Zendesk ticket to `solved`.
- **`PARTIALLY_RESOLVED`**: Execution completed, but follow-up validation remains unconfirmed; escalates for technician inspection.
- **`VERIFICATION_FAILED`**: Execution failed or post-checks failed; invokes recovery narrative and escalates to human support while leaving the Zendesk ticket unresolved (`escalated`).
- **`VERIFICATION_UNAVAILABLE`**: Endpoint went offline prior to independent verification; escalates without falsely closing the ticket.
