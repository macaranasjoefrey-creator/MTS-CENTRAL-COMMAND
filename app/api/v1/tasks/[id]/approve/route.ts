import { NextRequest, NextResponse } from 'next/server';
import { applyTaskDecision, readStore } from '@/lib/mts/store';
import { taskDecisionSchema } from '@/lib/mts/validation';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = taskDecisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid decision payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const state = readStore();
    const result = applyTaskDecision(
      state,
      id,
      parsed.data.decision,
      parsed.data.actor,
      parsed.data.actorRole,
      parsed.data.note
    );

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      task: result.task,
      zendeskTicket: result.zendeskTicket ?? null,
    });
  } catch {
    return NextResponse.json({ error: 'Malformed JSON request' }, { status: 400 });
  }
}
