import { NextRequest, NextResponse } from 'next/server';
import { readStore } from '@/lib/mts/store';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const organizationId = searchParams.get('organizationId');
  const state = readStore();

  const investigations = (state.investigations ?? []).filter((inv) =>
    organizationId ? inv.organizationId === organizationId : true
  );
  const invIds = new Set(investigations.map((i) => i.id));

  return NextResponse.json({
    investigations,
    diagnosticSessions: (state.diagnosticSessions ?? []).filter((d) =>
      invIds.has(d.supportRequestId)
    ),
    verificationRecords: (state.verificationRecords ?? []).filter((v) =>
      invIds.has(v.supportRequestId)
    ),
    escalations: (state.escalations ?? []).filter((e) => invIds.has(e.supportRequestId)),
    customerNotifications: (state.customerNotifications ?? []).filter((n) =>
      invIds.has(n.supportRequestId)
    ),
    zendeskSyncQueue: (state.zendeskSyncQueue ?? []).filter((q) =>
      invIds.has(q.supportRequestId)
    ),
  });
}
