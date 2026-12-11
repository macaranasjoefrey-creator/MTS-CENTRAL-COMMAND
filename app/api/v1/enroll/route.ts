import { NextRequest, NextResponse } from 'next/server';
import { readStore, redeemEnrollmentToken } from '@/lib/mts/store';
import { enrollDeviceSchema } from '@/lib/mts/validation';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = enrollDeviceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid device enrollment payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const state = readStore();
    const result = redeemEnrollmentToken(state, {
      plaintextToken: parsed.data.enrollmentToken,
      hostname: parsed.data.hostname,
      hardwareFingerprint: parsed.data.hardwareFingerprint,
      osVersion: parsed.data.osVersion,
      agentVersion: parsed.data.agentVersion,
      ipAddress: parsed.data.ipAddress,
      cpuModel: parsed.data.cpuModel,
      memoryGb: parsed.data.memoryGb,
      diskFreeGb: parsed.data.diskFreeGb,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        device: result.device,
        deviceCredential: result.deviceCredential,
        organizationId: result.device.organizationId,
        facilityId: result.device.facilityId,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Malformed JSON request' }, { status: 400 });
  }
}
