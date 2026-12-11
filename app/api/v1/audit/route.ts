import { NextRequest, NextResponse } from 'next/server';
import { readStore } from '@/lib/mts/store';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const organizationId = searchParams.get('organizationId');
  const state = readStore();

  const auditLogs = state.auditLogs.filter((entry) =>
    organizationId ? entry.organizationId === organizationId : true
  );

  return NextResponse.json({ auditLogs });
}
