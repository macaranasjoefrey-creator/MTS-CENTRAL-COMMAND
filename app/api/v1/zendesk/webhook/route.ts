import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { readStore } from '@/lib/mts/store';
import { SUPPORT_ISSUE_CATEGORIES } from '@/lib/mts/support/classifier';
import { intakeAndOrchestrateSupportRequest } from '@/lib/mts/support/orchestrator';

const zendeskWebhookSchema = z.object({
  webhookEventId: z.string().min(3).max(120),
  externalTicketId: z.string().min(2).max(80),
  organizationId: z.string().min(2).max(100),
  facilityId: z.string().max(100).nullable().optional(),
  customerId: z.string().min(1).max(120).default('cust-zendesk-webhook'),
  customerName: z.string().min(1).max(120),
  customerEmail: z.string().email().max(180),
  subject: z.string().min(3).max(200),
  description: z.string().min(3).max(4000),
  reportedCategory: z
    .enum(SUPPORT_ISSUE_CATEGORIES as [string, ...string[]])
    .default('Other Technical Issues'),
  selectedDeviceId: z.string().max(120).nullable().optional(),
  hostnameHint: z.string().max(120).nullable().optional(),
  autoRunPipeline: z.boolean().optional(),
});

function verifyWebhookHmac(rawBody: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  const normalizedHeader = signatureHeader.replace(/^sha256=/i, '').trim();
  const expectedBuf = Buffer.from(expected, 'utf8');
  const headerBuf = Buffer.from(normalizedHeader, 'utf8');
  if (expectedBuf.length !== headerBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, headerBuf);
}

export async function POST(req: NextRequest) {
  const rawBodyText = await req.text();
  const webhookSecret = process.env.ZENDESK_WEBHOOK_SECRET?.trim();

  if (webhookSecret) {
    const signature =
      req.headers.get('x-zendesk-webhook-signature') ??
      req.headers.get('x-mts-webhook-signature');
    if (!verifyWebhookHmac(rawBodyText, signature, webhookSecret)) {
      return NextResponse.json(
        { error: 'Invalid or missing Zendesk webhook HMAC signature.' },
        { status: 401 }
      );
    }
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBodyText);
  } catch {
    return NextResponse.json({ error: 'Malformed webhook JSON payload.' }, { status: 400 });
  }

  const parsed = zendeskWebhookSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Validation failed for Zendesk webhook event.',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      { status: 400 }
    );
  }

  const state = readStore();
  if (!state.organizations.some((o) => o.id === parsed.data.organizationId)) {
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
    externalTicketId: parsed.data.externalTicketId,
    webhookEventId: parsed.data.webhookEventId,
    source: 'zendesk_webhook',
    autoRunPipeline: parsed.data.autoRunPipeline,
  });

  return NextResponse.json(
    {
      ok: true,
      duplicateWebhook: result.duplicateWebhook,
      hmacVerified: Boolean(webhookSecret),
      investigation: result.investigation,
    },
    { status: result.duplicateWebhook ? 200 : 201 }
  );
}
