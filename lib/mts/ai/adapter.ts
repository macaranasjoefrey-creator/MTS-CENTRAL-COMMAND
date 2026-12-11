import crypto from 'node:crypto';
import { evaluateExecutionPolicy } from '../policy-engine.ts';
import type {
  AutomationModule,
  DeviceGroup,
  EnrolledDevice,
  Facility,
} from '../types.ts';
import {
  sanitizeDiagnosticText,
  validateStructuredAiResponse,
  type DiagnosticContract,
} from './contract.ts';
import { recordAiReasoningLog } from './logger.ts';
import {
  invokeGeminiHosted,
  invokeOllamaDirect,
  invokeOpenCodeServer,
  probeAiProviders,
  type ProviderId,
  type ProviderInferenceResult,
  type ProviderPreference,
} from './providers.ts';

export interface MtsDiagnosticRequest {
  device: EnrolledDevice;
  symptom: string;
  diagnosticLog: string;
  providerPreference: ProviderPreference;
  modules: AutomationModule[];
  facilities: Facility[];
  groups: DeviceGroup[];
  devices: EnrolledDevice[];
}

export interface MtsDiagnosticResult {
  ok: true;
  correlationId: string;
  requestId: string;
  provider: ProviderId;
  model: string;
  durationMs: number;
  contract: DiagnosticContract;
  warnings: string[];
  policyGateStatus: 'approved_for_queue' | 'requires_human_approval' | 'blocked_unknown_module';
  policyGateReason: string;
}

export interface MtsDiagnosticFailure {
  ok: false;
  status: number;
  correlationId: string;
  error: string;
}

export async function runDiagnosticWithAdapter(
  req: MtsDiagnosticRequest,
  customInvoker?: (provider: ProviderId, prompt: string, systemPrompt: string) => Promise<ProviderInferenceResult>
): Promise<MtsDiagnosticResult | MtsDiagnosticFailure> {
  const correlationId = `corr-${crypto.randomUUID().slice(0, 12)}`;
  const requestId = `req-${crypto.randomUUID().slice(0, 12)}`;
  const incidentId = `INC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  const sanitizedSymptom = sanitizeDiagnosticText(req.symptom);
  const sanitizedLog = sanitizeDiagnosticText(req.diagnosticLog);

  const approvedModules = req.modules.filter((m) => m.isApproved);
  const moduleCatalogText = approvedModules
    .map(
      (m) =>
        `- ${m.id} (Risk Level ${m.riskLevel}, Privilege ${m.requiredPrivilege}): ${m.name}. Recovery: ${m.recoveryProcedure}`
    )
    .join('\n');

  const systemPrompt = [
    'You are the MTS Intelligent Diagnostic Runtime.',
    'Analyze sanitized Windows endpoint telemetry and output ONLY valid JSON matching the MTS diagnostic schema.',
    'Select remediation.automation_module ONLY from the Approved MTS Modules list, or set it to null if human escalation is needed.',
    'Never emit raw shell commands, PowerShell scripts, or unapproved module IDs.',
    'authorization.risk_level must be one of: read_only, low_risk, privileged, high_risk.',
  ].join(' ');

  const prompt = [
    `Incident ID: ${incidentId}`,
    `Device ID: ${req.device.id}`,
    `Hostname: ${req.device.hostname} (${req.device.osVersion}, Agent ${req.device.agentVersion}, Free Disk ${req.device.diskFreeGb} GB)`,
    `Symptom: ${sanitizedSymptom}`,
    `Sanitized Diagnostic Log:\n${sanitizedLog}`,
    `Approved MTS Modules:\n${moduleCatalogText}`,
  ].join('\n\n');

  const candidateOrder: ProviderId[] =
    req.providerPreference === 'opencode'
      ? ['opencode-server']
      : req.providerPreference === 'ollama'
        ? ['ollama-local']
        : req.providerPreference === 'gemini'
          ? ['gemini-hosted']
          : ['opencode-server', 'ollama-local', 'gemini-hosted'];

  let selectedProviderOrder = candidateOrder;
  if (!customInvoker && req.providerPreference === 'auto') {
    const health = await probeAiProviders();
    const availableIds = new Set(health.filter((h) => h.available).map((h) => h.id));
    selectedProviderOrder = candidateOrder.filter((id) => availableIds.has(id));
  }

  if (selectedProviderOrder.length === 0) {
    recordAiReasoningLog({
      request_id: requestId,
      correlation_id: correlationId,
      incident_id: incidentId,
      device_id: req.device.id,
      provider: req.providerPreference,
      model: 'none',
      duration_ms: 0,
      validation_outcome: 'provider_error',
      policy_outcome: 'not_evaluated',
      error_detail: 'No AI inference provider available (OpenCode, Ollama, or Gemini).',
      created_at: new Date().toISOString(),
    });
    return {
      ok: false,
      status: 503,
      correlationId,
      error:
        'No AI diagnostic runtime is currently reachable (OpenCode localhost:4096 offline, Ollama localhost:11434 offline, and GEMINI_API_KEY unavailable). Deterministic MTS automation remains operational.',
    };
  }

  let inference: ProviderInferenceResult | null = null;
  const errors: string[] = [];

  for (const providerId of selectedProviderOrder) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (customInvoker) {
          inference = await customInvoker(providerId, prompt, systemPrompt);
        } else if (providerId === 'opencode-server') {
          inference = await invokeOpenCodeServer({ prompt, systemPrompt });
        } else if (providerId === 'ollama-local') {
          inference = await invokeOllamaDirect({ prompt, systemPrompt });
        } else {
          inference = await invokeGeminiHosted({ prompt, systemPrompt });
        }
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Provider invocation failed';
        errors.push(`${providerId}: ${msg}`);
      }
    }
    if (inference) break;
  }

  if (!inference) {
    recordAiReasoningLog({
      request_id: requestId,
      correlation_id: correlationId,
      incident_id: incidentId,
      device_id: req.device.id,
      provider: selectedProviderOrder.join(','),
      model: 'unavailable',
      duration_ms: 0,
      validation_outcome: 'provider_error',
      policy_outcome: 'not_evaluated',
      error_detail: errors.join(' | '),
      created_at: new Date().toISOString(),
    });
    return {
      ok: false,
      status: 502,
      correlationId,
      error: `All configured AI providers failed: ${errors.join(' | ')}`,
    };
  }

  const validation = validateStructuredAiResponse(
    inference.rawText,
    req.modules,
    incidentId,
    req.device.id
  );

  if (!validation.ok) {
    recordAiReasoningLog({
      request_id: requestId,
      correlation_id: correlationId,
      incident_id: incidentId,
      device_id: req.device.id,
      provider: inference.provider,
      model: inference.model,
      duration_ms: inference.durationMs,
      validation_outcome: 'rejected',
      policy_outcome: 'not_evaluated',
      error_detail: validation.error,
      created_at: new Date().toISOString(),
    });
    return {
      ok: false,
      status: 422,
      correlationId,
      error: validation.error,
    };
  }

  let policyGateStatus: MtsDiagnosticResult['policyGateStatus'] = 'blocked_unknown_module';
  let policyGateReason =
    'No approved automation module selected; route incident to human support escalation.';

  if (validation.matchedModule) {
    const gate = evaluateExecutionPolicy({
      organizationId: req.device.organizationId,
      actorRole: 'technician',
      origin: 'ai_proposal',
      targetScope: 'device',
      targetId: req.device.id,
      module: validation.matchedModule,
      facilities: req.facilities,
      groups: req.groups,
      devices: req.devices,
    });

    if (!gate.allowed) {
      policyGateStatus = 'blocked_unknown_module';
      policyGateReason = gate.reason;
    } else if (gate.initialStatus === 'pending_approval') {
      policyGateStatus = 'requires_human_approval';
      policyGateReason = gate.reason;
    } else {
      policyGateStatus = 'approved_for_queue';
      policyGateReason = gate.reason;
    }
  }

  recordAiReasoningLog({
    request_id: requestId,
    correlation_id: correlationId,
    incident_id: incidentId,
    device_id: req.device.id,
    provider: inference.provider,
    model: inference.model,
    duration_ms: inference.durationMs,
    validation_outcome: 'valid',
    policy_outcome: policyGateStatus,
    created_at: new Date().toISOString(),
  });

  return {
    ok: true,
    correlationId,
    requestId,
    provider: inference.provider,
    model: inference.model,
    durationMs: inference.durationMs,
    contract: validation.contract,
    warnings: validation.warnings,
    policyGateStatus,
    policyGateReason,
  };
}
