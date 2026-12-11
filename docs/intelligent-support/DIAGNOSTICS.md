# MTS Agent Diagnostics

## Read-Only Diagnostic Suites (`lib/mts/support/diagnostics-runner.ts`)

When an authorized online endpoint is identified, `runAgentDiagnosticSuite()` runs the category-matched read-only suite:

- **`printer`**: Checks Print Spooler queue depth, stalled SPL/SHD jobs (`EVENT_372`), driver availability (`DRIVER_NOT_PROVISIONED`), and facility printer profile alignment.
- **`network`**: Inspects IPv4 configuration, NIC/connection posture (`NET_LATENCY_HIGH`), and gateway/DNS reachability without capturing personal browsing traffic.
- **`m365`**: Checks OneDrive Known Folder Move policy hive alignment (`M365_SYNC_BASELINE_DRIFT`) without reading mailbox or document contents.
- **`software`**: Verifies Win32 inventory, memory, and disk free headroom (`LOW_DISK_SPACE`).
- **`computer`**: Captures CPU, RAM, disk headroom, OS build, and pending update posture (`PENDING_UPDATES_HIGH`).

All raw symptom strings pass through `sanitizeDiagnosticText()` to strip bearer tokens, API keys, and passwords before findings are stored or sent to OpenCode AI.
