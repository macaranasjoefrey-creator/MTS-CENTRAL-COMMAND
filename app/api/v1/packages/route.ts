import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { appendAuditLog, readStore, writeStore } from '@/lib/mts/store';

const createPackageSchema = z.object({
  organizationId: z.string().min(1),
  name: z.string().min(3).max(120),
  category: z.enum(['software', 'driver', 'configuration']),
  version: z.string().min(1).max(40),
  publisher: z.string().min(2).max(80),
  sha256: z.string().min(16).max(64),
  compatibility: z.string().min(3).max(80),
  sizeMb: z.number().positive().max(25000).default(24),
  signatureStatus: z.enum(['signed_trusted', 'unsigned', 'expired']).default('signed_trusted'),
  actor: z.string().default('admin@mts.local'),
  actorRole: z.enum(['admin', 'technician', 'viewer']).default('admin'),
});

const patchPackageSchema = z.object({
  organizationId: z.string().min(1),
  packageId: z.string().min(1),
  approvalStatus: z.enum(['approved', 'pending_review', 'deprecated']),
  actor: z.string().default('admin@mts.local'),
  actorRole: z.enum(['admin', 'technician', 'viewer']).default('admin'),
});

export async function GET() {
  const state = readStore();
  return NextResponse.json({ packages: state.packages ?? [] });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createPackageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid package metadata', details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    if (parsed.data.actorRole === 'viewer') {
      return NextResponse.json({ error: 'Viewer role cannot register packages.' }, { status: 403 });
    }

    const state = readStore();
    const pkg = {
      id: `pkg-${crypto.randomUUID().slice(0, 8)}`,
      name: parsed.data.name,
      category: parsed.data.category,
      version: parsed.data.version,
      publisher: parsed.data.publisher,
      sha256: parsed.data.sha256,
      signatureStatus: parsed.data.signatureStatus,
      integrityStatus: 'verified' as const,
      approvalStatus: 'pending_review' as const,
      compatibility: parsed.data.compatibility,
      sizeMb: parsed.data.sizeMb,
      updatedAt: new Date().toISOString(),
    };

    state.packages.unshift(pkg);
    appendAuditLog(state, {
      organizationId: parsed.data.organizationId,
      actor: parsed.data.actor,
      actorRole: parsed.data.actorRole,
      action: 'package.registered',
      targetType: 'package',
      targetId: pkg.id,
      outcome: 'pending',
      detail: `Registered ${pkg.name} v${pkg.version} for signature and policy review.`,
    });
    writeStore(state);
    return NextResponse.json({ package: pkg }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Malformed JSON request' }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = patchPackageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid package update payload' }, { status: 400 });
    }
    if (parsed.data.actorRole !== 'admin') {
      return NextResponse.json(
        { error: 'Only administrators may approve or deprecate repository packages.' },
        { status: 403 }
      );
    }

    const state = readStore();
    const pkg = state.packages.find((p) => p.id === parsed.data.packageId);
    if (!pkg) {
      return NextResponse.json({ error: 'Package not found.' }, { status: 404 });
    }
    if (parsed.data.approvalStatus === 'approved' && pkg.signatureStatus !== 'signed_trusted') {
      return NextResponse.json(
        { error: 'Unsigned or expired packages cannot be approved for production automation.' },
        { status: 422 }
      );
    }

    pkg.approvalStatus = parsed.data.approvalStatus;
    pkg.updatedAt = new Date().toISOString();

    appendAuditLog(state, {
      organizationId: parsed.data.organizationId,
      actor: parsed.data.actor,
      actorRole: parsed.data.actorRole,
      action: `package.${parsed.data.approvalStatus}`,
      targetType: 'package',
      targetId: pkg.id,
      outcome: 'completed',
      detail: `Updated ${pkg.name} v${pkg.version} approval status to ${pkg.approvalStatus}.`,
    });
    writeStore(state);
    return NextResponse.json({ package: pkg });
  } catch {
    return NextResponse.json({ error: 'Malformed JSON request' }, { status: 400 });
  }
}
