import fs from 'node:fs';
import path from 'node:path';

export interface AiReasoningLogEntry {
  request_id: string;
  correlation_id: string;
  incident_id: string;
  device_id: string;
  provider: string;
  model: string;
  duration_ms: number;
  validation_outcome: 'valid' | 'rejected' | 'provider_error';
  policy_outcome: 'approved_for_queue' | 'requires_human_approval' | 'blocked_unknown_module' | 'not_evaluated';
  error_detail?: string;
  created_at: string;
}

const LOG_DIR = path.join(process.cwd(), '.data');
const LOG_PATH = path.join(LOG_DIR, 'mts-ai-reasoning.log.jsonl');
const recentEntries: AiReasoningLogEntry[] = [];

export function recordAiReasoningLog(entry: AiReasoningLogEntry): void {
  recentEntries.unshift(entry);
  if (recentEntries.length > 100) {
    recentEntries.length = 100;
  }

  try {
    if (!fs.existsSync(LOG_DIR)) {
      fs.mkdirSync(LOG_DIR, { recursive: true });
    }
    fs.appendFileSync(LOG_PATH, `${JSON.stringify(entry)}\n`, 'utf8');
  } catch {
    // In-memory ring buffer remains available if filesystem is read-only
  }
}

export function getRecentAiReasoningLogs(limit = 20): AiReasoningLogEntry[] {
  if (recentEntries.length > 0) {
    return recentEntries.slice(0, limit);
  }
  try {
    if (fs.existsSync(LOG_PATH)) {
      const lines = fs
        .readFileSync(LOG_PATH, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean);
      const parsed = lines
        .slice(-limit)
        .reverse()
        .map((l) => JSON.parse(l) as AiReasoningLogEntry);
      return parsed;
    }
  } catch {
    // Ignore read failure
  }
  return [];
}
