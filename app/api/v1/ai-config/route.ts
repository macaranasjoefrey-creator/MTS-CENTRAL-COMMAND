import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { appendAuditLog, readStore, writeStore } from '@/lib/mts/store';

const updateAiSettingsSchema = z.object({
  organizationId: z.string().min(1),
  diagnosticsEnabled: z.boolean(),
  preferredProvider: z.enum(['auto', 'opencode', 'ollama', 'gemini']),
  selectedModel: z.string().min(2).max(80),
  timeoutSeconds: z.number().int().min(5).max(120),
  requireHumanApprovalLevel3: z.boolean(),
  actor: z.string().default('admin@mts.local'),
  actorRole: z.enum(['admin', 'technician', 'viewer']).default('admin'),
});

export async function GET() {
  const state = readStore();
  return NextResponse.json({ aiSettings: state.aiSettings });
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = updateAiSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid AI configuration payload' }, { status: 400 });
    }
    if (parsed.data.actorRole !== 'admin') {
      return NextResponse.json(
        { error: 'Only administrators may update AI runtime configuration.' },
        { status: 403 }
      );
    }

    const state = readStore();
    state.aiSettings = {
      ...state.aiSettings,
      diagnosticsEnabled: parsed.data.diagnosticsEnabled,
      preferredProvider: parsed.data.preferredProvider,
      selectedModel: parsed.data.selectedModel,
      timeoutSeconds: parsed.data.timeoutSeconds,
      requireHumanApprovalLevel3: parsed.data.requireHumanApprovalLevel3,
    };

    appendAuditLog(state, {
      organizationId: parsed.data.organizationId,
      actor: parsed.data.actor,
      actorRole: parsed.data.actorRole,
      action: 'ai_config.updated',
      targetType: 'ai_config',
      targetId: 'opencode-runtime',
      outcome: 'completed',
      detail: `AI provider set to ${state.aiSettings.preferredProvider} (${state.aiSettings.selectedModel}), diagnostics ${state.aiSettings.diagnosticsEnabled ? 'enabled' : 'disabled'}.`,
    });
    writeStore(state);
    return NextResponse.json({ aiSettings: state.aiSettings });
  } catch {
    return NextResponse.json({ error: 'Malformed JSON request' }, { status: 400 });
  }
}
