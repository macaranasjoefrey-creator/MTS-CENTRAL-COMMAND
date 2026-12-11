import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { readStore } from '@/lib/mts/store';
import { SUPPORT_ISSUE_CATEGORIES } from '@/lib/mts/support/classifier';
import { intakeAndOrchestrateSupportRequest } from '@/lib/mts/support/orchestrator';

const intakeSchema = z.object({
  organizationId: z.string().min(2).max(100),
  facilityId: z.string().min(2).max(100).nullable().optional(),
  customerId: z.string().min(1).max(120),
  customerName: z.string().min(1).max(120),
  customerEmail: z.string().email().max(180),
  subject: z.string().min(3).max(200),
  description: z.string().min(5).max(4000),
  reportedCategory: z.enum(SUPPORT_ISSUE_CATEGORIES as [string, ...string[]]),
  selectedDeviceId: z.string().max(120).nullable().optional(),
  hostnameHint: z.string().max(120).nullable().optional(),
  attachments: z.array(z.string().max(260)).max(10).optional(),
  externalTicketId: z.string().max(80).optional(),
  autoRunPipeline: z.boolean().optional(),
  simulateAiUnavailable: z.boolean().optional(),
  simulateZendeskUnavailable: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
  }

  const parsed = intakeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Validation failed for support request intake.',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      { status: 400 }
    );
  }

  const state = readStore();
  const orgExists = state.organizations.some((o) => o.id === parsed.data.organizationId);
  if (!orgExists) {
    return NextResponse.json({ error: 'Unknown organizationId.' }, { status: 404 });
  }

  const result = await intakeAndOrchestrateSupportRequest(state, {
    organizationId: parsed.data.organizationId,
    facilityId: parsed.data.facilityId ?? null,
    customerId: parsed.data.customerId,
    customerName: parsed.data.customerName,
    customerEmail: parsed.data.customerEmail,
    subject: parsed.data.subject,
    description: parsed.data.description,
    reportedCategory: parsed.data.reportedCategory as Parameters<
      typeof intakeAndOrchestrateSupportRequest
    >[1]['reportedCategory'],
    selectedDeviceId: parsed.data.selectedDeviceId ?? null,
    hostnameHint: parsed.data.hostnameHint ?? null,
    attachments: parsed.data.attachments ?? [],
    externalTicketId: parsed.data.externalTicketId,
    source: 'customer_portal',
    autoRunPipeline: parsed.data.autoRunPipeline,
    simulateAiUnavailable: parsed.data.simulateAiUnavailable,
    simulateZendeskUnavailable: parsed.data.simulateZendeskUnavailable,
  });

  return NextResponse.json(
    {
      ok: true,
      investigation: result.investigation,
      zendeskTicket:
        state.zendeskTickets.find((z) => z.supportRequestId === result.investigation.id) ?? null,
    },
    { status: 201 }
  );
}
