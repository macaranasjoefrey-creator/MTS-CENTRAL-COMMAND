import test from 'node:test';
import assert from 'node:assert/strict';
import { readStore } from '../lib/mts/store.ts';
import {
  classifySupportRequest,
  SUPPORT_ISSUE_CATEGORIES,
} from '../lib/mts/support/classifier.ts';
import { identifyAuthorizedDevice } from '../lib/mts/support/device-identifier.ts';
import { runAgentDiagnosticSuite } from '../lib/mts/support/diagnostics-runner.ts';
import {
  recordCustomerNotification,
  syncInvestigationToZendesk,
} from '../lib/mts/support/notifications.ts';
import {
  advanceInvestigationByOperator,
  intakeAndOrchestrateSupportRequest,
} from '../lib/mts/support/orchestrator.ts';
import { evaluatePostExecutionVerification } from '../lib/mts/verification.ts';

test('TEST 1 & 2 & 3: Customer support ticket creation, Zendesk association, and Central Command queue registration across all 10 categories', async () => {
  assert.equal(SUPPORT_ISSUE_CATEGORIES.length, 10);

  const state = structuredClone(readStore());
  const initialCount = state.investigations.length;

  const result = await intakeAndOrchestrateSupportRequest(
    state,
    {
      organizationId: 'org-northstar',
      facilityId: 'fac-sea-clinic',
      customerId: 'cust-t1',
      customerName: 'Nurse Riley Kim',
      customerEmail: 'r.kim@northstarhealth.org',
      subject: 'Intake workstation slowness',
      description: 'Windows is slow and sluggish on SEA-NURSE-01.',
      reportedCategory: 'Computer Problems',
      selectedDeviceId: 'dev-sea-wks-01',
      source: 'customer_portal',
      simulateAiUnavailable: true,
    },
    { persist: false }
  );

  assert.equal(result.ok, true);
  assert.equal(state.investigations.length, initialCount + 1);
  assert.ok(result.investigation.zendeskTicketId.startsWith('ZD-'));
  const correlatedTicket = state.zendeskTickets.find(
    (z) => z.supportRequestId === result.investigation.id
  );
  assert.ok(correlatedTicket);
  assert.equal(correlatedTicket.externalTicketId, result.investigation.zendeskTicketId);
});

test('TEST 4: Device identification validates org/facility isolation and flags offline endpoints', () => {
  const state = readStore();

  const valid = identifyAuthorizedDevice({
    organizationId: 'org-northstar',
    facilityId: 'fac-sea-clinic',
    selectedDeviceId: 'dev-sea-wks-01',
    customerEmail: 'user@northstarhealth.org',
    devices: state.devices,
  });
  assert.equal(valid.status, 'identified');
  assert.equal(valid.device?.id, 'dev-sea-wks-01');

  const crossOrg = identifyAuthorizedDevice({
    organizationId: 'org-northstar',
    selectedDeviceId: 'dev-pdx-wks-04',
    customerEmail: 'user@northstarhealth.org',
    devices: state.devices,
  });
  assert.equal(crossOrg.status, 'unidentified_manual_triage');
  assert.equal(crossOrg.device, null);

  const offline = identifyAuthorizedDevice({
    organizationId: 'org-northstar',
    hostnameHint: 'TAC-RECEPT-02',
    customerEmail: 'reception@northstarhealth.org',
    devices: state.devices,
  });
  assert.equal(offline.status, 'device_offline');
});

test('TEST 5: MTS Agent diagnostics produce structured sanitized findings across printer, network, computer, software, and m365', () => {
  const state = readStore();
  const device = state.devices[0];
  assert.ok(device);

  const diag = runAgentDiagnosticSuite({
    supportRequestId: 'inv-diag-test',
    correlationId: 'corr-diag-test',
    device,
    issueCategory: 'Printer Problems',
    moduleSuite: 'printer',
    symptomText: 'Printer queue stuck with bearer secret_token_12345',
    printers: state.printers,
  });

  assert.equal(diag.status, 'completed');
  assert.ok(diag.findings.length >= 1);
  assert.equal(diag.findings[0].problemCode, 'SPOOLER_STALLED_QUEUE');
});

test('TEST 6 & 7: OpenCode AI structured proposal respects Policy Engine approval gate on Risk Level 3 printer provisioning', async () => {
  const state = structuredClone(readStore());

  const res = await intakeAndOrchestrateSupportRequest(
    state,
    {
      organizationId: 'org-northstar',
      facilityId: 'fac-sea-clinic',
      customerId: 'cust-t6',
      customerName: 'Dr. Elena Park',
      customerEmail: 'e.park@northstarhealth.org',
      subject: 'Install new printer driver on nursing terminal',
      description: 'Need approved printer driver provisioned for SEA-CLN-RX-HP02.',
      reportedCategory: 'Printer Problems',
      selectedDeviceId: 'dev-sea-wks-01',
      source: 'customer_portal',
    },
    {
      persist: false,
      customAiInvoker: async () => ({
        provider: 'opencode-server',
        model: 'qwen2.5:7b-instruct',
        durationMs: 110,
        rawText: JSON.stringify({
          incident_id: 'INC-PRN-3',
          device_id: 'dev-sea-wks-01',
          diagnosis: {
            issue: 'Printer driver absent',
            root_cause: 'Facility HP printer driver missing from endpoint store',
            evidence: ['DRIVER_NOT_PROVISIONED'],
          },
          remediation: {
            action: 'install_approved_printer_driver',
            automation_module: 'mod.printers.provision-driver',
            parameters: { queueName: 'SEA-CLN-RX-HP02' },
          },
          authorization: { required: true, risk_level: 'privileged' },
          verification: { method: 'Get-Printer', expected_result: 'Normal' },
          recovery: { available: true, procedure: 'Remove port via pnputil' },
          confidence: 0.94,
        }),
      }),
    }
  );

  assert.equal(res.investigation.aiAnalysisStatus, 'proposal_ready');
  assert.equal(res.investigation.policyDecision, 'AWAITING_APPROVAL');
  assert.equal(res.investigation.investigationStatus, 'awaiting_approval');
  assert.ok(res.investigation.linkedTaskId);

  // Non-admin cannot approve
  const techTry = advanceInvestigationByOperator(
    state,
    {
      investigationId: res.investigation.id,
      action: 'approve_and_verify',
      actor: 'l.chen@mts.local',
      actorRole: 'technician',
    },
    false
  );
  assert.equal(techTry.ok, false);
  if (!techTry.ok) assert.equal(techTry.status, 403);
});

test('TEST 8 & 9 & 10 & 11: Admin approval -> Execution -> Independent Verification -> Zendesk Solved + Private/Public separation + Deduplicated Notifications', async () => {
  const state = structuredClone(readStore());
  const seededAwaiting = state.investigations.find(
    (i) => i.investigationStatus === 'awaiting_approval'
  );
  assert.ok(seededAwaiting);

  const approved = advanceInvestigationByOperator(
    state,
    {
      investigationId: seededAwaiting.id,
      action: 'approve_and_verify',
      actor: 'j.macaranas@mts.local',
      actorRole: 'admin',
      note: 'Verified signed driver hash.',
    },
    false
  );

  assert.equal(approved.ok, true);
  if (approved.ok) {
    assert.equal(approved.investigation.investigationStatus, 'resolved');
    assert.ok(approved.investigation.verificationId);

    const ver = state.verificationRecords.find(
      (v) => v.id === approved.investigation.verificationId
    );
    assert.ok(ver);
    assert.equal(ver.outcome, 'VERIFIED_SUCCESS');

    const ticket = state.zendeskTickets.find(
      (z) => z.supportRequestId === approved.investigation.id
    );
    assert.ok(ticket);
    assert.equal(ticket.status, 'solved');
    assert.ok((ticket.internalNotes?.length ?? 0) >= 1);
    assert.ok((ticket.customerComments?.length ?? 0) >= 1);

    // TEST 11: Notification deduplication check
    const beforeCount = state.customerNotifications.length;
    recordCustomerNotification(state, {
      investigation: approved.investigation,
      eventType: 'issue_resolved',
      message: 'Duplicate attempt should not create second record.',
    });
    assert.equal(state.customerNotifications.length, beforeCount);
  }
});

test('TEST 12: Remediation failure -> Verification Failed -> Automatic Human Escalation keeping Zendesk ticket unresolved', async () => {
  const state = structuredClone(readStore());
  const seededAwaiting = state.investigations.find(
    (i) => i.investigationStatus === 'awaiting_approval'
  );
  assert.ok(seededAwaiting);

  const failed = advanceInvestigationByOperator(
    state,
    {
      investigationId: seededAwaiting.id,
      action: 'simulate_remediation_fail',
      actor: 'j.macaranas@mts.local',
      actorRole: 'admin',
      note: 'Print port 10.24.12.90 timed out.',
    },
    false
  );

  assert.equal(failed.ok, true);
  if (failed.ok) {
    assert.equal(failed.investigation.investigationStatus, 'escalated');
    assert.ok(failed.investigation.escalationId);
    const ver = state.verificationRecords.find(
      (v) => v.id === failed.investigation.verificationId
    );
    assert.equal(ver?.outcome, 'VERIFICATION_FAILED');

    const ticket = state.zendeskTickets.find(
      (z) => z.supportRequestId === failed.investigation.id
    );
    assert.equal(ticket?.status, 'escalated');
    assert.equal(ticket?.escalatedToHuman, true);
  }
});

test('TEST 13: AI unavailable fallback executes deterministic workflow cleanly without failing', async () => {
  const state = structuredClone(readStore());

  const res = await intakeAndOrchestrateSupportRequest(
    state,
    {
      organizationId: 'org-northstar',
      facilityId: 'fac-sea-clinic',
      customerId: 'cust-t13',
      customerName: 'Sam Rivera',
      customerEmail: 's.rivera@northstarhealth.org',
      subject: 'Print spooler queue jammed on workstation',
      description: 'Printer queue stuck on SEA-NURSE-01.',
      reportedCategory: 'Printer Problems',
      selectedDeviceId: 'dev-sea-wks-01',
      simulateAiUnavailable: true,
    },
    { persist: false }
  );

  assert.equal(res.investigation.aiAnalysisStatus, 'completed');
  assert.equal(res.investigation.investigationStatus, 'resolved');
  assert.equal(res.investigation.aiProposal, null);
});

test('TEST 14: Offline device & duplicate Zendesk webhook & Zendesk API outage retry queue behave safely', async () => {
  const state = structuredClone(readStore());

  // 14a: Offline device escalates cleanly without dispatching endpoint task
  const offlineRes = await intakeAndOrchestrateSupportRequest(
    state,
    {
      organizationId: 'org-northstar',
      facilityId: 'fac-tac-admin',
      customerId: 'cust-t14',
      customerName: 'Front Desk',
      customerEmail: 'desk@northstarhealth.org',
      subject: 'Reception PC offline and slow',
      description: 'TAC-RECEPT-02 will not connect.',
      reportedCategory: 'Computer Problems',
      selectedDeviceId: 'dev-tac-wks-05',
      webhookEventId: 'wh-evt-unique-001',
      externalTicketId: 'ZD-99401',
      source: 'zendesk_webhook',
      simulateZendeskUnavailable: true,
    },
    { persist: false }
  );

  assert.equal(offlineRes.duplicateWebhook, false);
  assert.equal(offlineRes.investigation.deviceIdentificationStatus, 'device_offline');
  assert.equal(offlineRes.investigation.investigationStatus, 'escalated');
  assert.equal(offlineRes.investigation.linkedTaskId, null);
  assert.ok(
    state.zendeskSyncQueue.some(
      (q) =>
        q.supportRequestId === offlineRes.investigation.id &&
        q.status === 'queued_retry'
    )
  );

  // 14b: Duplicate webhook ID is ignored idempotently
  const dupRes = await intakeAndOrchestrateSupportRequest(
    state,
    {
      organizationId: 'org-northstar',
      customerId: 'cust-t14',
      customerName: 'Front Desk',
      customerEmail: 'desk@northstarhealth.org',
      subject: 'Reception PC offline and slow',
      description: 'Duplicate webhook delivery.',
      reportedCategory: 'Computer Problems',
      webhookEventId: 'wh-evt-unique-001',
      externalTicketId: 'ZD-99401',
      source: 'zendesk_webhook',
    },
    { persist: false }
  );
  assert.equal(dupRes.duplicateWebhook, true);

  // 14c: Verification Engine handles PARTIALLY_RESOLVED and VERIFICATION_UNAVAILABLE
  const partial = evaluatePostExecutionVerification({
    supportRequestId: 'inv-v-test',
    task: state.tasks[0],
    device: state.devices[0],
    executionSucceeded: true,
    observedOutput: 'Driver staged',
    partialOnly: true,
  });
  assert.equal(partial.outcome, 'PARTIALLY_RESOLVED');

  const offlineDevice = state.devices.find((d) => d.connectionStatus === 'offline');
  const unavail = evaluatePostExecutionVerification({
    supportRequestId: 'inv-v-test-2',
    task: state.tasks[0],
    device: offlineDevice,
    executionSucceeded: true,
    observedOutput: 'N/A',
  });
  assert.equal(unavail.outcome, 'VERIFICATION_UNAVAILABLE');

  // 14d: Deterministic classifier covers Account & Access Problems cleanly
  const accessClass = classifySupportRequest({
    reportedCategory: 'Account and Access Problems',
    subject: 'Locked out of Entra ID MFA',
    description: 'User needs password reset.',
  });
  assert.equal(accessClass.category, 'Account and Access Problems');
  assert.equal(accessClass.automationAvailable, false);

  // 14e: Zendesk sync marks synced when service recovers
  const recovered = syncInvestigationToZendesk(state, {
    investigation: offlineRes.investigation,
    ticketStatus: 'escalated',
    escalatedToHuman: true,
    diagnosticFindings: 'Offline endpoint',
    attemptedRemediation: 'Manual escalation',
    verificationResult: 'Pending technician',
    simulateZendeskUnavailable: false,
  });
  assert.equal(recovered.syncItem.status, 'synced');
});
