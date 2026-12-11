import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { evaluateExecutionPolicy } from '@/lib/mts/policy-engine';
import { appendAuditLog, readStore, writeStore } from '@/lib/mts/store';
import { dispatchTaskSchema } from '@/lib/mts/validation';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const organizationId = searchParams.get('organizationId');
  const status = searchParams.get('status');

  const state = readStore();
  const tasks = state.tasks.filter((t) => {
    if (organizationId && t.organizationId !== organizationId) return false;
    if (status && t.status !== status) return false;
    return true;
  });

  return NextResponse.json({ tasks });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = dispatchTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid task dispatch payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const state = readStore();
    const targetModule = state.modules.find((m) => m.id === parsed.data.moduleId);

    const evaluation = evaluateExecutionPolicy({
      organizationId: parsed.data.organizationId,
      actorRole: parsed.data.actorRole,
      origin: parsed.data.origin,
      targetScope: parsed.data.targetScope,
      targetId: parsed.data.targetId,
      module: targetModule,
      facilities: state.facilities,
      groups: state.groups,
      devices: state.devices,
    });

    if (!evaluation.allowed || evaluation.initialStatus === 'denied') {
      appendAuditLog(state, {
        organizationId: parsed.data.organizationId,
        actor: parsed.data.requestedBy,
        actorRole: parsed.data.actorRole,
        action: 'task.rejected_by_policy',
        targetType: 'policy',
        targetId: parsed.data.moduleId,
        outcome: 'denied',
        detail: evaluation.reason,
      });
      writeStore(state);
      return NextResponse.json({ error: evaluation.reason }, { status: 403 });
    }

    const nowIso = new Date().toISOString();
    const task = {
      id: `tsk-${crypto.randomUUID().slice(0, 8)}`,
      organizationId: parsed.data.organizationId,
      facilityId: evaluation.targetFacilityId,
      moduleId: targetModule!.id,
      moduleName: targetModule!.name,
      targetScope: parsed.data.targetScope,
      targetId: parsed.data.targetId,
      targetLabel: evaluation.targetLabel,
      targetDeviceIds: evaluation.resolvedDeviceIds,
      riskLevel: targetModule!.riskLevel,
      status: evaluation.initialStatus,
      requestedBy: parsed.data.requestedBy,
      approvedBy:
        evaluation.initialStatus === 'queued'
          ? `policy:auto-level-${targetModule!.riskLevel}`
          : null,
      origin: parsed.data.origin,
      policyReason: evaluation.reason,
      parameters: parsed.data.parameters,
      resultSummary: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.tasks.unshift(task);
    appendAuditLog(state, {
      organizationId: task.organizationId,
      actor: task.requestedBy,
      actorRole: parsed.data.actorRole,
      action: 'task.dispatched',
      targetType: 'task',
      targetId: task.id,
      outcome: task.status === 'pending_approval' ? 'pending' : 'allowed',
      detail: `${task.moduleId} dispatched to ${task.targetLabel} (${task.status}). ${evaluation.reason}`,
    });

    writeStore(state);
    return NextResponse.json({ task, policy: evaluation }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Malformed JSON request' }, { status: 400 });
  }
}
