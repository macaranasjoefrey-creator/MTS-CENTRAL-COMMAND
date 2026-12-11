import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  sanitizeDiagnosticText,
  validateStructuredAiResponse,
} from '../lib/mts/ai/contract.ts';
import { runDiagnosticWithAdapter } from '../lib/mts/ai/adapter.ts';
import { applyTaskDecision, readStore } from '../lib/mts/store.ts';
import { syncTaskVerificationToZendesk } from '../lib/mts/integrations/zendesk.ts';

test('opencode.json enforces conservative read-only diagnostic boundaries without secrets', () => {
  const raw = fs.readFileSync(path.join(process.cwd(), 'opencode.json'), 'utf8');
  const cfg = JSON.parse(raw);

  assert.equal(cfg.$schema, 'https://opencode.ai/config.json');
  assert.equal(cfg.share, 'disabled');
  assert.equal(cfg.automations, false);
  assert.ok(Array.isArray(cfg.permissions));
  assert.equal(
    cfg.permissions.some((p: { action: string; effect: string }) => p.action === 'external_directory' && p.effect === 'deny'),
    true
  );
  assert.equal(
    cfg.agents['mts-diagnostic'].permissions.some(
      (p: { action: string; effect: string }) => p.action === 'bash' && p.effect === 'deny'
    ),
    true
  );
});

test('sanitizeDiagnosticText strips bearer tokens, API keys, and passwords', () => {
  const raw =
    'Authorization: Bearer mtsdev_secret123456789\npassword=SuperSecret!123\napi_key: AIzaSyDummyTestKey1234567890abcdef';
  const clean = sanitizeDiagnosticText(raw);

  assert.equal(clean.includes('mtsdev_secret123456789'), false);
  assert.equal(clean.includes('SuperSecret!123'), false);
  assert.equal(clean.includes('AIzaSyDummyTestKey1234567890abcdef'), false);
  assert.ok(clean.includes('[REDACTED]'));
});

test('Contract validator rejects malformed JSON and shell injection parameters', () => {
  const state = readStore();

  const malformed = validateStructuredAiResponse(
    'not valid json {',
    state.modules,
    'INC-001',
    'dev-sea-wks-01'
  );
  assert.equal(malformed.ok, false);
  if (!malformed.ok) assert.equal(malformed.errorCode, 'MALFORMED_JSON');

  const injectionPayload = JSON.stringify({
    incident_id: 'INC-001',
    device_id: 'dev-sea-wks-01',
    diagnosis: {
      issue: 'Spooler stalled',
      root_cause: 'Corrupt SPL file',
      evidence: ['Event 372'],
    },
    remediation: {
      action: 'flush_spooler',
      automation_module: 'mod.remediate.spooler-reset',
      parameters: {
        queue: 'HP01 && powershell -EncodedCommand abc',
      },
    },
    authorization: { required: true, risk_level: 'low_risk' },
    verification: { method: 'Get-Service Spooler', expected_result: 'Running' },
    recovery: { available: true, procedure: 'Restore backup' },
  });

  const unsafe = validateStructuredAiResponse(
    injectionPayload,
    state.modules,
    'INC-001',
    'dev-sea-wks-01'
  );
  assert.equal(unsafe.ok, false);
  if (!unsafe.ok) assert.equal(unsafe.errorCode, 'UNSAFE_PARAMETERS');
});

test('Contract validator clears unauthorized module IDs to human escalation', () => {
  const state = readStore();
  const payload = JSON.stringify({
    incident_id: 'INC-002',
    device_id: 'dev-sea-wks-01',
    diagnosis: {
      issue: 'Unknown driver crash',
      root_cause: 'Kernel bugcheck',
      evidence: ['BugCheck 0x9F'],
    },
    remediation: {
      action: 'run_unapproved_script',
      automation_module: 'mod.unapproved.arbitrary-shell',
      parameters: {},
    },
    authorization: { required: false, risk_level: 'read_only' },
    verification: { method: 'Check event log', expected_result: 'No crash' },
    recovery: { available: true, procedure: 'Manual rollback' },
  });

  const res = validateStructuredAiResponse(payload, state.modules, 'INC-002', 'dev-sea-wks-01');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.matchedModule, null);
    assert.equal(res.contract.remediation.automation_module, null);
    assert.equal(res.warnings.length > 0, true);
  }
});

test('MtsAiAdapter fails over from unreachable OpenCode to Ollama and forces human approval on Level 3', async () => {
  const state = readStore();
  const device = state.devices[0];
  const attempts: string[] = [];

  const result = await runDiagnosticWithAdapter(
    {
      device,
      symptom: 'Printer driver missing on workstation',
      diagnosticLog: 'EventID 215: Printer driver installation failed.',
      providerPreference: 'auto',
      modules: state.modules,
      facilities: state.facilities,
      groups: state.groups,
      devices: state.devices,
    },
    async (provider) => {
      attempts.push(provider);
      if (provider === 'opencode-server') {
        throw new Error('ECONNREFUSED 127.0.0.1:4096');
      }
      return {
        provider: 'ollama-local',
        model: 'qwen2.5:7b-instruct',
        durationMs: 145,
        rawText: JSON.stringify({
          incident_id: 'INC-TEST',
          device_id: device.id,
          diagnosis: {
            issue: 'Printer driver missing',
            root_cause: 'Signed driver package absent in driver store',
            evidence: ['EventID 215'],
          },
          remediation: {
            action: 'install_approved_printer_driver',
            automation_module: 'mod.printers.provision-driver',
            parameters: { queueName: 'SEA-CLN-RX-HP02' },
          },
          authorization: { required: true, risk_level: 'privileged' },
          verification: { method: 'Get-Printer', expected_result: 'Normal' },
          recovery: { available: true, procedure: 'Remove port via pnputil' },
          confidence: 0.91,
        }),
      };
    }
  );

  assert.equal(result.ok, true);
  assert.ok(attempts.includes('opencode-server'));
  assert.ok(attempts.includes('ollama-local'));
  if (result.ok) {
    assert.equal(result.provider, 'ollama-local');
    assert.equal(result.policyGateStatus, 'requires_human_approval');
  }
});

test('Verification Engine updates Zendesk ticket idempotently on pass and fail', () => {
  const state = structuredClone(readStore());
  const pendingTask = state.tasks.find((t) => t.status === 'pending_approval');
  assert.ok(pendingTask);

  // Admin approves -> queued
  const approved = applyTaskDecision(
    state,
    pendingTask.id,
    'approve',
    'j.macaranas@mts.local',
    'admin',
    undefined,
    false
  );
  assert.equal(approved.ok, true);

  // Verification fails first -> ticket escalates to pending_human
  const initialCount = state.zendeskTickets.length;
  const failed = applyTaskDecision(
    state,
    pendingTask.id,
    'fail',
    'verification-engine',
    'admin',
    'Printer queue did not respond on TCP 9100.',
    false
  );
  assert.equal(failed.ok, true);
  if (failed.ok) {
    assert.ok(failed.zendeskTicket);
    assert.equal(failed.zendeskTicket.status, 'pending_human');
    assert.equal(failed.zendeskTicket.escalatedToHuman, true);
  }

  // Subsequent verification pass on same task updates existing correlated ticket without duplicating
  const updated = syncTaskVerificationToZendesk(state, {
    task: pendingTask,
    verificationPassed: true,
    verificationSummary: 'Printer online and test page confirmed.',
    escalateToHuman: false,
  });
  assert.equal(state.zendeskTickets.length, initialCount);
  assert.equal(updated.status, 'solved');
  assert.equal(updated.escalatedToHuman, false);
});

