import { NextRequest, NextResponse } from 'next/server';
import { runDiagnosticWithAdapter } from '@/lib/mts/ai/adapter';
import { appendAuditLog, readStore, writeStore } from '@/lib/mts/store';
import type { DiagnosticProposal } from '@/lib/mts/types';
import { diagnosticAnalyzeSchema } from '@/lib/mts/validation';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = diagnosticAnalyzeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid diagnostic analysis request', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const state = readStore();
    const device = state.devices.find(
      (d) =>
        d.id === parsed.data.deviceId &&
        d.organizationId === parsed.data.organizationId
    );
    if (!device) {
      return NextResponse.json(
        { error: 'Device not found in authorized organization scope.' },
        { status: 404 }
      );
    }

    const result = await runDiagnosticWithAdapter({
      device,
      symptom: parsed.data.symptom,
      diagnosticLog: parsed.data.diagnosticLog,
      providerPreference: parsed.data.providerPreference,
      modules: state.modules,
      facilities: state.facilities,
      groups: state.groups,
      devices: state.devices,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, correlationId: result.correlationId },
        { status: result.status }
      );
    }

    const proposal: DiagnosticProposal = {
      incidentId: result.contract.incident_id,
      correlationId: result.correlationId,
      summary: result.contract.diagnosis.issue,
      probableCause: result.contract.diagnosis.root_cause,
      evidence: result.contract.diagnosis.evidence,
      recommendedAction: result.contract.remediation.action,
      recommendedModuleId: result.contract.remediation.automation_module,
      recommendedParameters: result.contract.remediation.parameters,
      expectedOutcome: result.contract.verification.expected_result,
      verificationMethod: result.contract.verification.method,
      recoveryProcedure: result.contract.recovery.procedure,
      confidence: result.contract.confidence,
      risks: result.warnings,
      requiresHumanApproval: result.policyGateStatus !== 'approved_for_queue',
      runtimeProvider: result.provider,
      modelId: result.model,
      durationMs: result.durationMs,
      policyGateStatus: result.policyGateStatus,
      policyGateReason: result.policyGateReason,
      rawContract: result.contract,
    };

    appendAuditLog(state, {
      organizationId: device.organizationId,
      actor: `${result.provider}:${result.model}`,
      actorRole: 'policy_engine',
      action: 'diagnostic.analyzed',
      targetType: 'diagnostic',
      targetId: device.id,
      outcome:
        result.policyGateStatus === 'blocked_unknown_module'
          ? 'denied'
          : result.policyGateStatus === 'requires_human_approval'
            ? 'pending'
            : 'allowed',
      detail: `[${result.correlationId}] ${device.hostname} -> ${result.policyGateStatus} (${proposal.recommendedModuleId ?? 'human-escalation'}).`,
    });

    writeStore(state);
    return NextResponse.json({ proposal });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Diagnostic AI evaluation failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
