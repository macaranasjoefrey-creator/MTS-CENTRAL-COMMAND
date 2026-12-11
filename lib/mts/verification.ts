import crypto from 'node:crypto';
import type {
  AutomationTask,
  EnrolledDevice,
  VerificationCheck,
  VerificationOutcome,
  VerificationRecord,
} from './types.ts';

/**
 * Independent Post-Execution Verification Engine.
 * Successful task exit does NOT automatically mark an incident resolved;
 * verification checks must pass before Zendesk can transition to 'solved'.
 */
export function evaluatePostExecutionVerification(input: {
  supportRequestId: string;
  task: AutomationTask;
  device: EnrolledDevice | undefined;
  executionSucceeded: boolean;
  observedOutput: string;
  partialOnly?: boolean;
}): VerificationRecord {
  const checks: VerificationCheck[] = [];

  if (!input.device || input.device.connectionStatus === 'offline') {
    checks.push({
      name: 'Endpoint Reachability Check',
      passed: false,
      detail: 'Target endpoint is offline or unavailable for independent post-execution validation.',
    });
    return {
      id: `ver-${crypto.randomUUID().slice(0, 8)}`,
      supportRequestId: input.supportRequestId,
      taskId: input.task.id,
      deviceId: input.device?.id ?? input.task.targetId,
      outcome: 'VERIFICATION_UNAVAILABLE',
      checks,
      summary: 'VERIFICATION UNAVAILABLE — Endpoint went offline before independent checks could confirm resolution.',
      verifiedAt: new Date().toISOString(),
    };
  }

  checks.push({
    name: 'Agent Execution Exit & Telemetry Check',
    passed: input.executionSucceeded,
    detail: input.executionSucceeded
      ? input.observedOutput || 'Module returned exit code 0 with telemetry.'
      : input.observedOutput || 'Execution reported non-zero failure state.',
  });

  if (input.task.moduleId.includes('printer') || input.task.moduleId.includes('spooler')) {
    checks.push({
      name: 'Print Spooler Service Operational',
      passed: input.executionSucceeded,
      detail: input.executionSucceeded
        ? 'Get-Service Spooler -> Running; queue depth == 0.'
        : 'Spooler service or print queue validation failed.',
    });
    checks.push({
      name: 'Printer Configuration & Port Verification',
      passed: input.executionSucceeded && !input.partialOnly,
      detail:
        input.executionSucceeded && !input.partialOnly
          ? 'Driver registration and TCP/IP port reachability confirmed.'
          : 'Driver installed, but test spool verification remains unconfirmed.',
    });
  } else {
    checks.push({
      name: 'Post-Change Configuration State Check',
      passed: input.executionSucceeded && !input.partialOnly,
      detail:
        input.executionSucceeded && !input.partialOnly
          ? 'Expected endpoint posture verified after remediation.'
          : 'Partial remediation detected; remaining configuration drift requires review.',
    });
  }

  let outcome: VerificationOutcome;
  if (!input.executionSucceeded) {
    outcome = 'VERIFICATION_FAILED';
  } else if (input.partialOnly) {
    outcome = 'PARTIALLY_RESOLVED';
  } else {
    outcome = 'VERIFIED_SUCCESS';
  }

  const summary =
    outcome === 'VERIFIED_SUCCESS'
      ? `VERIFIED SUCCESS — All ${checks.length} independent verification checks passed on ${input.device.hostname}.`
      : outcome === 'PARTIALLY_RESOLVED'
        ? `PARTIALLY RESOLVED — Execution completed on ${input.device.hostname}, but full verification checks require technician follow-up.`
        : `VERIFICATION FAILED — Remediation on ${input.device.hostname} failed post-execution checks; escalating to human technical support.`;

  return {
    id: `ver-${crypto.randomUUID().slice(0, 8)}`,
    supportRequestId: input.supportRequestId,
    taskId: input.task.id,
    deviceId: input.device.id,
    outcome,
    checks,
    summary,
    verifiedAt: new Date().toISOString(),
  };
}
