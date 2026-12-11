import { NextResponse } from 'next/server';
import { getRecentAiReasoningLogs } from '@/lib/mts/ai/logger';
import { probeAiProviders } from '@/lib/mts/ai/providers';

export async function GET() {
  const [providers, reasoningLogs] = await Promise.all([
    probeAiProviders(),
    Promise.resolve(getRecentAiReasoningLogs(15)),
  ]);

  return NextResponse.json({
    providers,
    reasoningLogs,
    checkedAt: new Date().toISOString(),
  });
}
