# Structured AI Response Schema

All AI diagnostic outputs must validate against `diagnosticContractSchema` (`lib/mts/ai/contract.ts`). Malformed JSON, missing fields, or unrecognized automation module IDs are rejected before reaching the execution queue.

## Canonical Contract

```json
{
  "incident_id": "INC-20261211-001",
  "device_id": "dev-sea-wks-02",
  "correlation_id": "corr-8f12c9a0",
  "diagnosis": {
    "issue": "Windows Print Spooler queue stalled on clinical label printer",
    "root_cause": "Corrupted SPL/SHD spool artifact blocking port IP_10.24.12.90",
    "evidence": [
      "EventID 372: Document 184 failed to print",
      "QueueDepth: 14, Stalled SPL bytes: 204800"
    ]
  },
  "remediation": {
    "action": "flush_stalled_spooler_queue",
    "automation_module": "mod.remediate.spooler-reset",
    "parameters": {
      "backupStalledJobs": "true"
    }
  },
  "authorization": {
    "required": true,
    "risk_level": "low_risk"
  },
  "verification": {
    "method": "Confirm Spooler service Running and queue depth == 0",
    "expected_result": "Print Spooler healthy with 0 stalled jobs"
  },
  "recovery": {
    "available": true,
    "procedure": "Restore archived SPL/SHD files from %ProgramData%\\MTS\\Rollback"
  },
  "confidence": 0.89
}
```

## Security Validation Rules

- `remediation.automation_module` must either be `null` (escalate to human technician) or strictly match an approved module `id` in `automation_modules`.
- `remediation.parameters` keys and values are length-bounded strings checked against shell injection tokens (`&&`, `;`, `|`, `` ` ``, `$(`).
