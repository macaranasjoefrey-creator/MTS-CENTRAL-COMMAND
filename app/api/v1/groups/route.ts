import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { appendAuditLog, readStore, writeStore } from '@/lib/mts/store';

const createGroupSchema = z.object({
  organizationId: z.string().min(1),
  facilityId: z.string().min(1),
  name: z.string().min(2).max(80),
  description: z.string().max(240).default(''),
  deviceIds: z.array(z.string()).default([]),
  actor: z.string().default('admin@mts.local'),
  actorRole: z.enum(['admin', 'technician', 'viewer']).default('admin'),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid device group payload' }, { status: 400 });
    }
    if (parsed.data.actorRole === 'viewer') {
      return NextResponse.json({ error: 'Viewer role cannot create device groups.' }, { status: 403 });
    }

    const state = readStore();
    const facility = state.facilities.find(
      (f) => f.id === parsed.data.facilityId && f.organizationId === parsed.data.organizationId
    );
    if (!facility) {
      return NextResponse.json({ error: 'Facility not in organization scope.' }, { status: 403 });
    }

    const validDeviceIds = parsed.data.deviceIds.filter((id) =>
      state.devices.some((d) => d.id === id && d.organizationId === parsed.data.organizationId)
    );

    const group = {
      id: `grp-${crypto.randomUUID().slice(0, 8)}`,
      organizationId: parsed.data.organizationId,
      facilityId: parsed.data.facilityId,
      name: parsed.data.name,
      description: parsed.data.description,
      deviceIds: validDeviceIds,
    };

    state.groups.unshift(group);
    appendAuditLog(state, {
      organizationId: group.organizationId,
      actor: parsed.data.actor,
      actorRole: parsed.data.actorRole,
      action: 'group.created',
      targetType: 'device',
      targetId: group.id,
      outcome: 'completed',
      detail: `Created device group "${group.name}" with ${validDeviceIds.length} endpoint(s).`,
    });
    writeStore(state);
    return NextResponse.json({ group }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Malformed JSON request' }, { status: 400 });
  }
}
