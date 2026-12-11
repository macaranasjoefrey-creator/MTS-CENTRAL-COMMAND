import { NextResponse } from 'next/server';
import { readStore } from '@/lib/mts/store';

export async function GET() {
  const state = readStore();
  return NextResponse.json({
    status: 'healthy',
    service: 'mts-central-command-api',
    sprint: 'sprint-1-foundation',
    storageMode: 'local-dev-repository',
    postgresConfigured: Boolean(process.env.DATABASE_URL),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    counts: {
      organizations: state.organizations.length,
      facilities: state.facilities.length,
      devices: state.devices.length,
      modules: state.modules.length,
      pendingApprovals: state.tasks.filter((t) => t.status === 'pending_approval').length,
    },
    timestamp: new Date().toISOString(),
  });
}
