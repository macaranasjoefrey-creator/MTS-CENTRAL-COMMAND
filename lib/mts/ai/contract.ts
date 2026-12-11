import { z } from 'zod';
import type { AutomationModule } from '../types.ts';

export const diagnosticContractSchema = z.object({
  incident_id: z.string().min(3).max(64),
  device_id: z.string().min(2).max(64),
  diagnosis: z.object({
    issue: z.string().min(3).max(300),
    root_cause: z.string().min(3).max(500),
    evidence: z.array(z.string().min(1).max(300)).min(1).max(10),
  }),
  remediation: z.object({
    action: z.string().min(2).max(120),
    automation_module: z.string().min(2).max(120).nullable(),
    parameters: z.record(z.string(), z.string().max(240)).default({}),
  }),
  authorization: z.object({
    required: z.boolean(),
    risk_level: z.enum(['read_only', 'low_risk', 'privileged', 'high_risk']),
  }),
  verification: z.object({
    method: z.string().min(3).max(300),
    expected_result: z.string().min(3).max(300),
  }),
  recovery: z.object({
    available: z.boolean(),
    procedure: z.string().min(3).max(400),
  }),
  confidence: z.number().min(0).max(1).default(0.75),
});

export type DiagnosticContract = z.infer<typeof diagnosticContractSchema>;

const SHELL_INJECTION_PATTERN = /(&&|\|\||;|`|\$\(|>\s*\/|Invoke-Expression|\biex\b)/i;

export function sanitizeDiagnosticText(input: string): string {
  return input
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .replace(/\b(AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{16,}|mtsdev_[A-Za-z0-9_-]{12,})\b/g, '[REDACTED_SECRET]')
    .replace(/(password|secret|api_key|token)\s*[:=]\s*\S+/gi, '$1=[REDACTED]');
}

function stripJsonFence(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

export type ContractValidationResult =
  | {
      ok: true;
      contract: DiagnosticContract;
      matchedModule: AutomationModule | null;
      warnings: string[];
    }
  | {
      ok: false;
      errorCode: 'MALFORMED_JSON' | 'SCHEMA_VIOLATION' | 'UNSAFE_PARAMETERS';
      error: string;
    };

export function validateStructuredAiResponse(
  rawText: string,
  approvedModules: AutomationModule[],
  expectedIncidentId: string,
  expectedDeviceId: string
): ContractValidationResult {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripJsonFence(rawText));
  } catch {
    return {
      ok: false,
      errorCode: 'MALFORMED_JSON',
      error: 'AI runtime returned non-JSON output; rejected before policy evaluation.',
    };
  }

  const parsed = diagnosticContractSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return {
      ok: false,
      errorCode: 'SCHEMA_VIOLATION',
      error: `AI response violated diagnosticContractSchema: ${parsed.error.issues[0]?.message ?? 'invalid structure'}.`,
    };
  }

  const contract: DiagnosticContract = {
    ...parsed.data,
    incident_id: expectedIncidentId,
    device_id: expectedDeviceId,
  };

  for (const [k, v] of Object.entries(contract.remediation.parameters)) {
    if (SHELL_INJECTION_PATTERN.test(k) || SHELL_INJECTION_PATTERN.test(v)) {
      return {
        ok: false,
        errorCode: 'UNSAFE_PARAMETERS',
        error: `Rejected unsafe shell metacharacters in AI-proposed parameter "${k}".`,
      };
    }
  }

  const warnings: string[] = [];
  let matchedModule: AutomationModule | null = null;
  if (contract.remediation.automation_module) {
    const found = approvedModules.find(
      (m) => m.id === contract.remediation.automation_module && m.isApproved
    );
    if (!found) {
      warnings.push(
        `AI proposed unapproved/unknown module "${contract.remediation.automation_module}"; cleared for human escalation.`
      );
      contract.remediation.automation_module = null;
      contract.authorization.required = true;
      contract.authorization.risk_level = 'high_risk';
    } else {
      matchedModule = found;
    }
  }

  return {
    ok: true,
    contract,
    matchedModule,
    warnings,
  };
}
