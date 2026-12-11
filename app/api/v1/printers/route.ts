import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { appendAuditLog, readStore, writeStore } from '@/lib/mts/store';

const createPrinterSchema = z.object({
  organizationId: z.string().min(1),
  facilityId: z.string().min(1),
  name: z.string().min(3).max(80),
  model: z.string().min(3).max(80),
  driverName: z.string().min(3).max(120),
  driverVersion: z.string().min(2).max(40),
  portAddress: z.string().min(4).max(45),
  supportedOs: z.string().min(3).max(80).default('Windows 11 x64'),
  actor: z.string().default('admin@mts.local'),
  actorRole: z.enum(['admin', 'technician', 'viewer']).default('admin'),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const organizationId = searchParams.get('organizationId');
  const state = readStore();
  const printers = (state.printers ?? []).filter((p) =>
    organizationId ? p.organizationId === organizationId : true
  );
  return NextResponse.json({ printers });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createPrinterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid printer profile payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    if (parsed.data.actorRole === 'viewer') {
      return NextResponse.json({ error: 'Viewer role cannot register printers.' }, { status: 403 });
    }

    const state = readStore();
    const printer = {
      id: `prt-${crypto.randomUUID().slice(0, 8)}`,
      organizationId: parsed.data.organizationId,
      facilityId: parsed.data.facilityId,
      name: parsed.data.name,
      model: parsed.data.model,
      driverName: parsed.data.driverName,
      driverVersion: parsed.data.driverVersion,
      portAddress: parsed.data.portAddress,
      packageAvailable: true,
      supportedOs: parsed.data.supportedOs,
      deploymentStatus: 'ready' as const,
      deployedEndpoints: 0,
      lastDeployedAt: null,
    };

    state.printers.unshift(printer);
    appendAuditLog(state, {
      organizationId: printer.organizationId,
      actor: parsed.data.actor,
      actorRole: parsed.data.actorRole,
      action: 'printer.registered',
      targetType: 'printer',
      targetId: printer.id,
      outcome: 'completed',
      detail: `Registered printer ${printer.name} (${printer.model}) using driver ${printer.driverName}.`,
    });
    writeStore(state);
    return NextResponse.json({ printer }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Malformed JSON request' }, { status: 400 });
  }
}
