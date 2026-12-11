import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { appendAuditLog, readStore, writeStore } from '@/lib/mts/store';
import { generateOpaqueToken } from '@/lib/mts/policy-engine';
import { createEnrollmentTokenSchema } from '@/lib/mts/validation';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const organizationId = searchParams.get('organizationId');
  const state = readStore();

  const tokens = state.enrollmentTokens
    .filter((t) => (!organizationId ? true : t.organizationId === organizationId))
    .map((t) => ({
      id: t.id,
      organizationId: t.organizationId,
      facilityId: t.facilityId,
      tokenPrefix: t.tokenPrefix,
      issuedBy: t.issuedBy,
      expiresAt: t.expiresAt,
      consumedAt: t.consumedAt,
      consumedByDeviceId: t.consumedByDeviceId,
      createdAt: t.createdAt,
    }));

  return NextResponse.json({ tokens });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createEnrollmentTokenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid enrollment token request', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.actorRole === 'viewer') {
      return NextResponse.json(
        { error: 'Viewer role is not permitted to issue enrollment tokens.' },
        { status: 403 }
      );
    }

    const state = readStore();
    const facility = state.facilities.find(
      (f) =>
        f.id === parsed.data.facilityId &&
        f.organizationId === parsed.data.organizationId
    );
    if (!facility) {
      return NextResponse.json(
        { error: 'Facility does not belong to the specified organization.' },
        { status: 403 }
      );
    }

    const { plaintext, tokenHash, tokenPrefix } = generateOpaqueToken('MTS-ENR');
    const now = Date.now();
    const record = {
      id: `tok-${crypto.randomUUID().slice(0, 8)}`,
      organizationId: parsed.data.organizationId,
      facilityId: parsed.data.facilityId,
      tokenHash,
      tokenPrefix,
      issuedBy: parsed.data.issuedBy,
      expiresAt: new Date(now + parsed.data.ttlMinutes * 60_000).toISOString(),
      consumedAt: null,
      consumedByDeviceId: null,
      createdAt: new Date(now).toISOString(),
    };

    state.enrollmentTokens.unshift(record);
    appendAuditLog(state, {
      organizationId: record.organizationId,
      actor: parsed.data.issuedBy,
      actorRole: parsed.data.actorRole,
      action: 'enrollment_token.issued',
      targetType: 'enrollment_token',
      targetId: record.id,
      outcome: 'allowed',
      detail: `Issued single-use enrollment token (${record.tokenPrefix}…) for ${facility.name}.`,
    });

    writeStore(state);
    return NextResponse.json(
      {
        token: plaintext,
        record: {
          id: record.id,
          organizationId: record.organizationId,
          facilityId: record.facilityId,
          tokenPrefix: record.tokenPrefix,
          issuedBy: record.issuedBy,
          expiresAt: record.expiresAt,
          createdAt: record.createdAt,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Malformed JSON request' }, { status: 400 });
  }
}
