import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { appendAuditLog, readStore, writeStore } from '@/lib/mts/store';

const patchModuleSchema = z.object({
  organizationId: z.string().min(1),
  moduleId: z.string().min(1),
  isApproved: z.boolean(),
  actor: z.string().default('admin@mts.local'),
  actorRole: z.enum(['admin', 'technician', 'viewer']).default('admin'),
});

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = patchModuleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid module update payload' }, { status: 400 });
    }
    if (parsed.data.actorRole !== 'admin') {
      return NextResponse.json(
        { error: 'Only administrators may approve or disable automation modules.' },
        { status: 403 }
      );
    }

    const state = readStore();
    const mod = state.modules.find((m) => m.id === parsed.data.moduleId);
    if (!mod) {
      return NextResponse.json({ error: 'Module not found.' }, { status: 404 });
    }

    mod.isApproved = parsed.data.isApproved;
    appendAuditLog(state, {
      organizationId: parsed.data.organizationId,
      actor: parsed.data.actor,
      actorRole: parsed.data.actorRole,
      action: parsed.data.isApproved ? 'module.enabled' : 'module.disabled',
      targetType: 'policy',
      targetId: mod.id,
      outcome: 'completed',
      detail: `${mod.name} (${mod.id}) set to ${mod.isApproved ? 'approved' : 'disabled'}.`,
    });
    writeStore(state);
    return NextResponse.json({ module: mod });
  } catch {
    return NextResponse.json({ error: 'Malformed JSON request' }, { status: 400 });
  }
}
