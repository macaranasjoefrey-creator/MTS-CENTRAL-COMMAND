import { NextRequest, NextResponse } from 'next/server';
import { readStore } from '@/lib/mts/store';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const organizationId = searchParams.get('organizationId');
  const facilityId = searchParams.get('facilityId');
  const status = searchParams.get('status');
  const q = searchParams.get('q')?.trim().toLowerCase();

  const state = readStore();

  const devices = state.devices.filter((d) => {
    if (organizationId && d.organizationId !== organizationId) return false;
    if (facilityId && d.facilityId !== facilityId) return false;
    if (status && d.connectionStatus !== status) return false;
    if (q) {
      const hay = `${d.hostname} ${d.osVersion} ${d.ipAddress} ${d.hardwareFingerprint}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const facilities = organizationId
    ? state.facilities.filter((f) => f.organizationId === organizationId)
    : state.facilities;

  const groups = organizationId
    ? state.groups.filter((g) => g.organizationId === organizationId)
    : state.groups;

  return NextResponse.json({
    organizations: state.organizations,
    facilities,
    groups,
    devices,
    modules: state.modules,
  });
}
