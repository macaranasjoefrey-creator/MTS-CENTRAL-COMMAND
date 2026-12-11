import { NextRequest, NextResponse } from 'next/server';
import { readStore } from '@/lib/mts/store';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const organizationId = searchParams.get('organizationId');
  const state = readStore();

  const tickets = (state.zendeskTickets ?? []).filter((t) =>
    organizationId ? t.organizationId === organizationId : true
  );

  return NextResponse.json({
    tickets,
    liveApiConfigured: Boolean(
      process.env.ZENDESK_SUBDOMAIN &&
        process.env.ZENDESK_EMAIL &&
        process.env.ZENDESK_API_TOKEN
    ),
  });
}
