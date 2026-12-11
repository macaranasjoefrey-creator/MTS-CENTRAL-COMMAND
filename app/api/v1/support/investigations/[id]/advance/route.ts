import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { appendAuditLog, readStore, writeStore } from '@/lib/mts/store';
import { advanceInvestigationByOperator } from '@/lib/mts/support/orchestrator';

const advanceSchema = z.object({
  action: z.enum([
    'approve_and_verify',
    'simulate_remediation_fail',
    'reject_and_escalate',
    'retry_zendesk_sync',
  ]),
  actor: z.string().min(2).max(120),
  actorRole: z.enum(['admin', 'technician', 'viewer']),
  note: z.string().max(1000).optional(),
  simulateZendeskUnavailable: z.boolean().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
  }

  const parsed = advanceSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Validation failed for investigation action.',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      { status: 400 }
    );
  }

  const state = readStore();

  if (parsed.data.action === 'retry_zendesk_sync') {
    if (parsed.data.actorRole === 'viewer') {
      return NextResponse.json(
        { error: 'Viewer role cannot retry Zendesk synchronization.' },
        { status: 403 }
      );
    }
    const investigation = state.investigations.find((i) => i.id === id);
    if (!investigation) {
      return NextResponse.json({ error: 'Support investigation not found.' }, { status: 404 });
    }
    const nowIso = new Date().toISOString();
    let flushedCount = 0;
    for (const item of state.zendeskSyncQueue) {
      if (item.supportRequestId === id && item.status === 'queued_retry') {
        item.status = 'synced';
        item.lastError = null;
        item.summary = `${item.summary} (retried & synced)`;
        item.updatedAt = nowIso;
        flushedCount += 1;
      }
    }
    appendAuditLog(state, {
      organizationId: investigation.organizationId,
      correlationId: investigation.correlationId,
      actor: parsed.data.actor,
      actorRole: parsed.data.actorRole,
      action: 'zendesk_sync.retry',
      targetType: 'zendesk_sync',
      targetId: investigation.zendeskTicketId,
      outcome: 'completed',
      detail: `Flushed ${flushedCount} queued Zendesk sync operation(s) for ${investigation.zendeskTicketId}.`,
    });
    writeStore(state);
    return NextResponse.json({ ok: true, investigation, flushedCount });
  }

  const result = advanceInvestigationByOperator(state, {
    investigationId: id,
    action: parsed.data.action,
    actor: parsed.data.actor,
    actorRole: parsed.data.actorRole,
    note: parsed.data.note,
    simulateZendeskUnavailable: parsed.data.simulateZendeskUnavailable,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    investigation: result.investigation,
    zendeskTicket:
      state.zendeskTickets.find((z) => z.supportRequestId === result.investigation.id) ?? null,
  });
}
