import { NextRequest, NextResponse } from 'next/server';
import { appendAuditLog, readStore, writeStore } from '@/lib/mts/store';
import { heartbeatSchema } from '@/lib/mts/validation';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = heartbeatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid heartbeat payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const state = readStore();
    const device = state.devices.find((d) => d.id === id);
    if (!device) {
      return NextResponse.json({ error: 'Device not found' }, { status: 404 });
    }

    device.connectionStatus = parsed.data.connectionStatus;
    device.lastHeartbeatAt = new Date().toISOString();
    if (parsed.data.agentVersion !== undefined) device.agentVersion = parsed.data.agentVersion;
    if (parsed.data.diskFreeGb !== undefined) device.diskFreeGb = parsed.data.diskFreeGb;
    if (parsed.data.pendingUpdates !== undefined) device.pendingUpdates = parsed.data.pendingUpdates;
    if (parsed.data.printersDetected !== undefined) device.printersDetected = parsed.data.printersDetected;

    appendAuditLog(state, {
      organizationId: device.organizationId,
      actor: device.hostname,
      actorRole: 'endpoint_agent',
      action: 'device.heartbeat',
      targetType: 'device',
      targetId: device.id,
      outcome: 'completed',
      detail: `Heartbeat received (${device.connectionStatus}, disk ${device.diskFreeGb} GB free).`,
    });

    writeStore(state);
    return NextResponse.json({ device });
  } catch {
    return NextResponse.json({ error: 'Malformed JSON request' }, { status: 400 });
  }
}
