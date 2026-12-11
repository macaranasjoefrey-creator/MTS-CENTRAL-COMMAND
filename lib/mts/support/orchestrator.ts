import crypto from 'node:crypto';
import { runDiagnosticWithAdapter } from '../ai/adapter.ts';
import type { ProviderId, ProviderInferenceResult } from '../ai/providers.ts';
import { evaluateExecutionPolicy } from '../policy-engine.ts';
import { appendAuditLog, writeStore } from '../store.ts';
import type {
  AutomationTask,
  DiagnosticProposal,
  EscalationRecord,
  MtsStoreState,
  OperatorRole,
  SupportInvestigation,
  SupportIssueCategory,
  SupportTimelineEvent,
} from '../types.ts';
import { evaluatePostExecutionVerification } from '../verification.ts';
import { classifySupportRequest } from './classifier.ts';
import { identifyAuthorizedDevice } from './device-identifier.ts';
import { runAgentDiagnosticSuite } from './diagnostics-runner.ts';
import { recordCustomerNotification, syncInvestigationToZendesk } from './notifications.ts';

function pushTimeline(
  investigation: SupportInvestigation,
  event: Omit<SupportTimelineEvent, 'id' | 'timestamp'>
) {
  investigation.timeline.push({
    ...event,
    id: `evt-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
  });
  investigation.updatedAt = new Date().toISOString();
}

function escalateInvestigation(
  state: MtsStoreState,
  investigation: SupportInvestigation,
  reason: string,
  remainingIssues: string,
  assignedTechnician = 'j.macaranas@mts.local',
  simulateZendeskUnavailable = false
): EscalationRecord {
  if (!Array.isArray(state.escalations)) state.escalations = [];

  const diagSummary =
    state.diagnosticSessions
      .filter((s) => investigation.diagnosticSessionIds.includes(s.id))
      .flatMap((s) => s.findings.map((f) => f.summary))
      .join(' | ') || 'No automated endpoint diagnostics completed.';

  const escalation: EscalationRecord = {
    id: `esc-${crypto.randomUUID().slice(0, 8)}`,
    supportRequestId: investigation.id,
    zendeskTicketId: investigation.zendeskTicketId,
    reason,
    assignedTechnician,
    handoffSummary: [
      `Ticket: ${investigation.zendeskTicketId} | Customer: ${investigation.customerName} (${investigation.customerEmail})`,
      `Classification: ${investigation.classification.category} (${investigation.classification.technicalService})`,
      `Diagnostics: ${diagSummary}`,
      `AI Assessment: ${investigation.aiProposal?.probableCause ?? investigation.aiAnalysisStatus}`,
    ].join('\n'),
    remainingIssues,
    createdAt: new Date().toISOString(),
  };

  state.escalations.unshift(escalation);
  investigation.escalationId = escalation.id;
  investigation.investigationStatus = 'escalated';
  investigation.assignedTechnician = assignedTechnician;

  pushTimeline(investigation, {
    stage: 'escalation',
    title: 'Escalated to Human Technical Support',
    detail: reason,
    status: 'warning',
    actor: 'mts-orchestrator',
  });

  syncInvestigationToZendesk(state, {
    investigation,
    ticketStatus: 'escalated',
    escalatedToHuman: true,
    diagnosticFindings: diagSummary,
    attemptedRemediation: investigation.linkedTaskId
      ? `Task ${investigation.linkedTaskId}`
      : 'None (escalated prior to execution)',
    verificationResult: remainingIssues,
    internalNote: escalation.handoffSummary,
    customerComment:
      'Your support request has been escalated to an MTS support engineer with full diagnostic findings attached.',
    simulateZendeskUnavailable,
  });

  recordCustomerNotification(state, {
    investigation,
    eventType: 'incident_escalated',
    message: `Ticket ${investigation.zendeskTicketId} has been assigned to ${assignedTechnician} for hands-on technician review.`,
  });

  appendAuditLog(state, {
    organizationId: investigation.organizationId,
    correlationId: investigation.correlationId,
    actor: 'mts-orchestrator',
    actorRole: 'policy_engine',
    action: 'support.escalated',
    targetType: 'escalation',
    targetId: escalation.id,
    outcome: 'pending',
    detail: `Escalated ${investigation.zendeskTicketId}: ${reason}`,
  });

  return escalation;
}

export interface SupportIntakeInput {
  organizationId: string;
  facilityId?: string | null;
  customerId: string;
  customerName: string;
  customerEmail: string;
  subject: string;
  description: string;
  reportedCategory: SupportIssueCategory;
  selectedDeviceId?: string | null;
  hostnameHint?: string | null;
  attachments?: string[];
  externalTicketId?: string;
  webhookEventId?: string;
  source?: 'customer_portal' | 'zendesk_webhook';
  autoRunPipeline?: boolean;
  simulateAiUnavailable?: boolean;
  simulateZendeskUnavailable?: boolean;
}

export async function intakeAndOrchestrateSupportRequest(
  state: MtsStoreState,
  input: SupportIntakeInput,
  options?: {
    persist?: boolean;
    customAiInvoker?: (
      provider: ProviderId,
      prompt: string,
      systemPrompt: string
    ) => Promise<ProviderInferenceResult>;
  }
): Promise<{
  ok: true;
  duplicateWebhook: boolean;
  investigation: SupportInvestigation;
}> {
  if (!Array.isArray(state.investigations)) state.investigations = [];
  if (!Array.isArray(state.diagnosticSessions)) state.diagnosticSessions = [];
  if (!Array.isArray(state.processedWebhookIds)) state.processedWebhookIds = [];

  if (input.webhookEventId && state.processedWebhookIds.includes(input.webhookEventId)) {
    const existingInv = state.investigations.find(
      (i) => i.zendeskTicketId === input.externalTicketId
    ) ?? state.investigations[0];
    return { ok: true, duplicateWebhook: true, investigation: existingInv };
  }

  if (input.webhookEventId) {
    state.processedWebhookIds.unshift(input.webhookEventId);
    if (state.processedWebhookIds.length > 500) {
      state.processedWebhookIds = state.processedWebhookIds.slice(0, 500);
    }
  }

  const nowIso = new Date().toISOString();
  const invId = `inv-${crypto.randomUUID().slice(0, 8)}`;
  const correlationId = `corr-${crypto.randomUUID().slice(0, 12)}`;
  const zdNum =
    parseInt(crypto.createHash('sha256').update(invId).digest('hex').slice(0, 5), 16) % 90000 +
    10000;
  const zendeskTicketId = input.externalTicketId || `ZD-${zdNum}`;

  // Step 1: Deterministic Classification
  const classification = classifySupportRequest({
    reportedCategory: input.reportedCategory,
    subject: input.subject,
    description: input.description,
  });

  // Step 2: Backend Device Identification & Ownership Validation
  const deviceMatch = identifyAuthorizedDevice({
    organizationId: input.organizationId,
    facilityId: input.facilityId,
    selectedDeviceId: input.selectedDeviceId,
    hostnameHint: input.hostnameHint,
    customerEmail: input.customerEmail,
    devices: state.devices,
  });

  const resolvedFacilityId =
    deviceMatch.device?.facilityId ?? input.facilityId ?? null;

  const investigation: SupportInvestigation = {
    id: invId,
    correlationId,
    zendeskTicketId,
    organizationId: input.organizationId,
    facilityId: resolvedFacilityId,
    customerId: input.customerId,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    subject: input.subject,
    description: input.description,
    reportedCategory: input.reportedCategory,
    attachments: input.attachments ?? [],
    classification,
    selectedDeviceId: input.selectedDeviceId ?? null,
    identifiedDeviceId: deviceMatch.device?.id ?? null,
    deviceIdentificationStatus: deviceMatch.status,
    investigationStatus: 'new_ticket',
    aiAnalysisStatus: 'not_started',
    policyDecision: null,
    policyReason: null,
    aiProposal: null,
    linkedTaskId: null,
    assignedTechnician: null,
    diagnosticSessionIds: [],
    verificationId: null,
    escalationId: null,
    timeline: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  pushTimeline(investigation, {
    stage: input.source === 'zendesk_webhook' ? 'zendesk_intake' : 'customer_portal',
    title:
      input.source === 'zendesk_webhook'
        ? `Zendesk Webhook Received (${zendeskTicketId})`
        : 'Customer Submitted Support Request',
    detail: `${input.customerName} (${input.reportedCategory}): ${input.subject}`,
    status: 'completed',
    actor: input.customerEmail,
  });

  pushTimeline(investigation, {
    stage: 'classification',
    title: `Classified: ${classification.category}`,
    detail: `${classification.technicalService} · Severity ${classification.severity.toUpperCase()} · ${classification.rationale}`,
    status: 'completed',
    actor: 'mts-classifier',
  });

  pushTimeline(investigation, {
    stage: 'device_identification',
    title:
      deviceMatch.status === 'identified'
        ? `Identified Endpoint: ${deviceMatch.device?.hostname}`
        : deviceMatch.status === 'device_offline'
          ? `Endpoint Offline: ${deviceMatch.device?.hostname}`
          : 'Endpoint Unidentified — Human Triage',
    detail: deviceMatch.reason,
    status: deviceMatch.status === 'identified' ? 'completed' : 'warning',
    actor: 'mts-device-identifier',
  });

  state.investigations.unshift(investigation);

  syncInvestigationToZendesk(state, {
    investigation,
    ticketStatus: 'open',
    escalatedToHuman: false,
    diagnosticFindings: deviceMatch.reason,
    attemptedRemediation: 'Investigation initiated',
    verificationResult: 'Pending diagnostics',
    internalNote: `Correlation ID: ${correlationId} | Classification: ${classification.category}`,
    customerComment: `We have received your support request (${zendeskTicketId}) and initiated automated diagnostics.`,
    simulateZendeskUnavailable: input.simulateZendeskUnavailable,
  });

  recordCustomerNotification(state, {
    investigation,
    eventType: 'ticket_received',
    message: `Support request ${zendeskTicketId} received: "${input.subject}".`,
  });

  appendAuditLog(state, {
    organizationId: investigation.organizationId,
    correlationId,
    actor: input.customerEmail,
    actorRole: input.source === 'zendesk_webhook' ? 'zendesk_webhook' : 'customer_portal',
    action: 'support_request.created',
    targetType: 'support_request',
    targetId: investigation.id,
    outcome: 'completed',
    detail: `Created ${investigation.id} (${zendeskTicketId}) classified as ${classification.category}.`,
  });

  // Step 3: Continue automated investigation pipeline if requested
  if (input.autoRunPipeline !== false) {
    if (deviceMatch.status !== 'identified' || !deviceMatch.device) {
      escalateInvestigation(
        state,
        investigation,
        deviceMatch.reason,
        'Endpoint is offline or unidentified; technician intervention required.',
        'j.macaranas@mts.local',
        input.simulateZendeskUnavailable
      );
    } else if (!classification.automationAvailable && classification.recommendedDiagnosticSuite === 'manual') {
      escalateInvestigation(
        state,
        investigation,
        classification.rationale,
        'Category requires human technician verification (e.g., identity/access or manual request).',
        'j.macaranas@mts.local',
        input.simulateZendeskUnavailable
      );
    } else {
      // Run MTS Agent Diagnostics
      investigation.investigationStatus = 'diagnosing';
      recordCustomerNotification(state, {
        investigation,
        eventType: 'investigation_started',
        message: `Automated diagnostics started on ${deviceMatch.device.hostname}.`,
      });

      const diagSession = runAgentDiagnosticSuite({
        supportRequestId: investigation.id,
        correlationId,
        device: deviceMatch.device,
        issueCategory: classification.category,
        moduleSuite: classification.recommendedDiagnosticSuite,
        symptomText: `${input.subject} ${input.description}`,
        printers: state.printers,
      });

      state.diagnosticSessions.unshift(diagSession);
      investigation.diagnosticSessionIds.push(diagSession.id);

      pushTimeline(investigation, {
        stage: 'agent_diagnostics',
        title: `MTS Agent Diagnostics Completed (${diagSession.moduleSuite})`,
        detail: diagSession.findings.map((f) => f.summary).join(' '),
        status: 'completed',
        actor: deviceMatch.device.hostname,
      });

      recordCustomerNotification(state, {
        investigation,
        eventType: 'diagnostics_completed',
        message: `Initial diagnostics completed on ${deviceMatch.device.hostname}.`,
      });

      // Run OpenCode AI Analysis (with deterministic fallback if AI unavailable)
      investigation.investigationStatus = 'ai_analyzing';
      investigation.aiAnalysisStatus = 'analyzing';

      let chosenModuleId = classification.recommendedModuleId;
      let proposalParams: Record<string, string> = {};

      if (!input.simulateAiUnavailable) {
        const aiRes = await runDiagnosticWithAdapter(
          {
            device: deviceMatch.device,
            symptom: `${input.subject}\n${input.description}`,
            diagnosticLog: JSON.stringify(diagSession.findings, null, 2),
            providerPreference: 'auto',
            modules: state.modules,
            facilities: state.facilities,
            groups: state.groups,
            devices: state.devices,
          },
          options?.customAiInvoker
        );

        if (aiRes.ok) {
          const proposal: DiagnosticProposal = {
            incidentId: aiRes.contract.incident_id,
            correlationId: aiRes.correlationId,
            summary: aiRes.contract.diagnosis.issue,
            probableCause: aiRes.contract.diagnosis.root_cause,
            evidence: aiRes.contract.diagnosis.evidence,
            recommendedAction: aiRes.contract.remediation.action,
            recommendedModuleId: aiRes.contract.remediation.automation_module,
            recommendedParameters: aiRes.contract.remediation.parameters,
            expectedOutcome: aiRes.contract.verification.expected_result,
            verificationMethod: aiRes.contract.verification.method,
            recoveryProcedure: aiRes.contract.recovery.procedure,
            confidence: aiRes.contract.confidence,
            risks: aiRes.warnings,
            requiresHumanApproval: aiRes.policyGateStatus !== 'approved_for_queue',
            runtimeProvider: aiRes.provider,
            modelId: aiRes.model,
            durationMs: aiRes.durationMs,
            policyGateStatus: aiRes.policyGateStatus,
            policyGateReason: aiRes.policyGateReason,
            rawContract: aiRes.contract,
          };
          investigation.aiProposal = proposal;
          investigation.aiAnalysisStatus = proposal.recommendedModuleId
            ? 'proposal_ready'
            : 'human_escalation_recommended';
          chosenModuleId = proposal.recommendedModuleId ?? chosenModuleId;
          proposalParams = proposal.recommendedParameters;

          pushTimeline(investigation, {
            stage: 'opencode_analysis',
            title: `OpenCode AI Proposal Ready (${proposal.runtimeProvider})`,
            detail: `${proposal.probableCause} -> Recommended: ${proposal.recommendedModuleId ?? 'Human Escalation'}`,
            status: 'completed',
            actor: `${proposal.runtimeProvider}:${proposal.modelId}`,
          });
        } else {
          investigation.aiAnalysisStatus = 'unavailable_deterministic_fallback';
          pushTimeline(investigation, {
            stage: 'opencode_analysis',
            title: 'AI Unavailable — Deterministic Workflow Active',
            detail: `${aiRes.error} Continuing with deterministic rule classification.`,
            status: 'warning',
            actor: 'mts-ai-adapter',
          });
        }
      } else {
        investigation.aiAnalysisStatus = 'unavailable_deterministic_fallback';
        pushTimeline(investigation, {
          stage: 'opencode_analysis',
          title: 'AI Unavailable — Deterministic Fallback',
          detail: 'AI runtime bypassed or offline; deterministic workflow continues safely.',
          status: 'warning',
          actor: 'mts-ai-adapter',
        });
      }

      // Policy Engine Validation Gate
      const targetModule = chosenModuleId
        ? state.modules.find((m) => m.id === chosenModuleId)
        : undefined;

      const policyGate = evaluateExecutionPolicy({
        organizationId: investigation.organizationId,
        actorRole: 'technician',
        origin: investigation.aiProposal ? 'ai_proposal' : 'operator',
        targetScope: 'device',
        targetId: deviceMatch.device.id,
        module: targetModule,
        facilities: state.facilities,
        groups: state.groups,
        devices: state.devices,
      });

      if (!policyGate.allowed || !targetModule) {
        investigation.policyDecision = targetModule ? 'REJECTED' : 'HUMAN_REVIEW_REQUIRED';
        investigation.policyReason = policyGate.reason;
        pushTimeline(investigation, {
          stage: 'policy_validation',
          title: `Policy Gate: ${investigation.policyDecision}`,
          detail: policyGate.reason,
          status: 'warning',
          actor: 'mts-policy-engine',
        });
        escalateInvestigation(
          state,
          investigation,
          policyGate.reason,
          'No authorized deterministic automation available or policy rejected request.',
          'j.macaranas@mts.local',
          input.simulateZendeskUnavailable
        );
      } else {
        const task: AutomationTask = {
          id: `tsk-${crypto.randomUUID().slice(0, 8)}`,
          organizationId: investigation.organizationId,
          facilityId: policyGate.targetFacilityId,
          supportRequestId: investigation.id,
          moduleId: targetModule.id,
          moduleName: targetModule.name,
          targetScope: 'device',
          targetId: deviceMatch.device.id,
          targetLabel: policyGate.targetLabel,
          targetDeviceIds: policyGate.resolvedDeviceIds,
          riskLevel: targetModule.riskLevel,
          status: policyGate.initialStatus as AutomationTask['status'],
          requestedBy: investigation.customerEmail,
          approvedBy:
            policyGate.initialStatus === 'queued'
              ? `policy:auto-level-${targetModule.riskLevel}`
              : null,
          origin: investigation.aiProposal ? 'ai_proposal' : 'operator',
          policyReason: policyGate.reason,
          parameters: proposalParams,
          resultSummary: null,
          durationSeconds: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        state.tasks.unshift(task);
        investigation.linkedTaskId = task.id;

        if (policyGate.initialStatus === 'pending_approval') {
          investigation.policyDecision = 'AWAITING_APPROVAL';
          investigation.policyReason = policyGate.reason;
          investigation.investigationStatus = 'awaiting_approval';

          pushTimeline(investigation, {
            stage: 'policy_validation',
            title: 'Policy Validation: AWAITING APPROVAL',
            detail: policyGate.reason,
            status: 'pending',
            actor: 'mts-policy-engine',
          });

          syncInvestigationToZendesk(state, {
            investigation,
            ticketStatus: 'pending_human',
            escalatedToHuman: false,
            diagnosticFindings: diagSession.findings.map((f) => f.summary).join(' | '),
            attemptedRemediation: `${targetModule.id} (awaiting administrator approval)`,
            verificationResult: 'Pending administrator approval',
            internalNote: `Task ${task.id} queued for Risk Level ${targetModule.riskLevel} admin approval.`,
            simulateZendeskUnavailable: input.simulateZendeskUnavailable,
          });
        } else {
          // Auto-approved Level 1/2 -> Execute + Independent Verification
          investigation.policyDecision = 'APPROVED';
          investigation.policyReason = policyGate.reason;
          investigation.investigationStatus = 'remediating';

          pushTimeline(investigation, {
            stage: 'policy_validation',
            title: 'Policy Validation: APPROVED',
            detail: policyGate.reason,
            status: 'completed',
            actor: 'mts-policy-engine',
          });

          recordCustomerNotification(state, {
            investigation,
            eventType: 'remediation_initiated',
            message: `Automated remediation (${targetModule.name}) initiated on ${deviceMatch.device.hostname}.`,
          });

          const executionOutput = `Executed ${targetModule.id} on ${deviceMatch.device.hostname} (exit code 0).`;
          task.status = 'completed';
          task.durationSeconds = 9;
          task.resultSummary = executionOutput;
          task.updatedAt = new Date().toISOString();

          pushTimeline(investigation, {
            stage: 'remediation',
            title: `MTS Execution Service: ${targetModule.name}`,
            detail: executionOutput,
            status: 'completed',
            actor: 'mts-execution-service',
          });

          const verification = evaluatePostExecutionVerification({
            supportRequestId: investigation.id,
            task,
            device: deviceMatch.device,
            executionSucceeded: true,
            observedOutput: executionOutput,
          });
          if (!Array.isArray(state.verificationRecords)) state.verificationRecords = [];
          state.verificationRecords.unshift(verification);
          investigation.verificationId = verification.id;

          if (verification.outcome === 'VERIFIED_SUCCESS') {
            investigation.investigationStatus = 'resolved';
            investigation.aiAnalysisStatus = 'completed';
            pushTimeline(investigation, {
              stage: 'verification',
              title: 'Verification Engine: VERIFIED SUCCESS',
              detail: verification.summary,
              status: 'completed',
              actor: 'verification-engine',
            });

            syncInvestigationToZendesk(state, {
              investigation,
              ticketStatus: 'solved',
              escalatedToHuman: false,
              diagnosticFindings: diagSession.findings.map((f) => f.summary).join(' | '),
              attemptedRemediation: `${targetModule.id} (completed)`,
              verificationResult: verification.summary,
              internalNote: `Automated resolution verified (${verification.id}).`,
              customerComment: `Your issue on ${deviceMatch.device.hostname} has been resolved and independently verified.`,
              simulateZendeskUnavailable: input.simulateZendeskUnavailable,
            });

            recordCustomerNotification(state, {
              investigation,
              eventType: 'issue_resolved',
              message: `Support request ${zendeskTicketId} resolved and verified on ${deviceMatch.device.hostname}.`,
            });
          } else {
            escalateInvestigation(
              state,
              investigation,
              verification.summary,
              'Verification checks did not pass.',
              'j.macaranas@mts.local',
              input.simulateZendeskUnavailable
            );
          }
        }
      }
    }
  }

  if (options?.persist !== false) {
    writeStore(state);
  }
  return { ok: true, duplicateWebhook: false, investigation };
}

export function advanceInvestigationByOperator(
  state: MtsStoreState,
  input: {
    investigationId: string;
    action: 'approve_and_verify' | 'simulate_remediation_fail' | 'reject_and_escalate';
    actor: string;
    actorRole: OperatorRole;
    note?: string;
    simulateZendeskUnavailable?: boolean;
  },
  persist = true
):
  | { ok: true; investigation: SupportInvestigation }
  | { ok: false; status: number; error: string } {
  const investigation = state.investigations.find((i) => i.id === input.investigationId);
  if (!investigation) {
    return { ok: false, status: 404, error: 'Support investigation not found.' };
  }
  if (input.actorRole !== 'admin') {
    return {
      ok: false,
      status: 403,
      error: 'Only administrators may authorize or reject policy-gated remediation.',
    };
  }

  const task = investigation.linkedTaskId
    ? state.tasks.find((t) => t.id === investigation.linkedTaskId)
    : undefined;
  const device = investigation.identifiedDeviceId
    ? state.devices.find((d) => d.id === investigation.identifiedDeviceId)
    : undefined;

  if (input.action === 'reject_and_escalate') {
    if (task) {
      task.status = 'rejected';
      task.approvedBy = input.actor;
      task.resultSummary = input.note || 'Rejected by administrator.';
      task.updatedAt = new Date().toISOString();
    }
    investigation.policyDecision = 'REJECTED';
    escalateInvestigation(
      state,
      investigation,
      input.note || 'Administrator rejected automated remediation; escalated to technician.',
      'Manual technician intervention requested.',
      input.actor,
      input.simulateZendeskUnavailable
    );
  } else if (input.action === 'simulate_remediation_fail') {
    if (task) {
      task.status = 'failed';
      task.approvedBy = input.actor;
      task.resultSummary = input.note || 'Execution failed; recovery procedure invoked.';
      task.updatedAt = new Date().toISOString();
    }
    const verification = evaluatePostExecutionVerification({
      supportRequestId: investigation.id,
      task:
        task ??
        ({
          id: 'tsk-manual',
          moduleId: 'mod.remediate.spooler-reset',
          targetId: device?.id ?? 'unknown',
        } as AutomationTask),
      device,
      executionSucceeded: false,
      observedOutput: input.note || 'Remediation module exited with non-zero code.',
    });
    state.verificationRecords.unshift(verification);
    investigation.verificationId = verification.id;
    pushTimeline(investigation, {
      stage: 'verification',
      title: `Verification Engine: ${verification.outcome}`,
      detail: verification.summary,
      status: 'failed',
      actor: 'verification-engine',
    });
    escalateInvestigation(
      state,
      investigation,
      verification.summary,
      'Automated remediation failed verification; ticket remains unresolved for human support.',
      input.actor,
      input.simulateZendeskUnavailable
    );
  } else {
    if (task) {
      task.status = 'completed';
      task.approvedBy = input.actor;
      task.durationSeconds = 11;
      task.resultSummary = input.note || `Approved by ${input.actor} and executed cleanly.`;
      task.updatedAt = new Date().toISOString();
    }
    investigation.policyDecision = 'APPROVED';
    pushTimeline(investigation, {
      stage: 'remediation',
      title: `Authorized & Executed by ${input.actor}`,
      detail: task?.resultSummary ?? 'Approved remediation executed.',
      status: 'completed',
      actor: input.actor,
    });

    const verification = evaluatePostExecutionVerification({
      supportRequestId: investigation.id,
      task:
        task ??
        ({
          id: 'tsk-manual',
          moduleId: 'mod.printers.provision-driver',
          targetId: device?.id ?? 'unknown',
        } as AutomationTask),
      device,
      executionSucceeded: true,
      observedOutput: task?.resultSummary ?? 'Execution succeeded',
    });
    state.verificationRecords.unshift(verification);
    investigation.verificationId = verification.id;

    if (verification.outcome === 'VERIFIED_SUCCESS') {
      investigation.investigationStatus = 'resolved';
      investigation.aiAnalysisStatus = 'completed';
      pushTimeline(investigation, {
        stage: 'verification',
        title: 'Verification Engine: VERIFIED SUCCESS',
        detail: verification.summary,
        status: 'completed',
        actor: 'verification-engine',
      });
      syncInvestigationToZendesk(state, {
        investigation,
        ticketStatus: 'solved',
        escalatedToHuman: false,
        diagnosticFindings: 'Post-execution diagnostics confirmed healthy state.',
        attemptedRemediation: task ? `${task.moduleId} (completed)` : 'Approved remediation',
        verificationResult: verification.summary,
        internalNote: `Approved by ${input.actor}; verified (${verification.id}).`,
        customerComment: `Your support request (${investigation.zendeskTicketId}) has been resolved and verified.`,
        simulateZendeskUnavailable: input.simulateZendeskUnavailable,
      });
      recordCustomerNotification(state, {
        investigation,
        eventType: 'issue_resolved',
        message: `Ticket ${investigation.zendeskTicketId} verified and resolved.`,
      });
    } else {
      escalateInvestigation(
        state,
        investigation,
        verification.summary,
        'Post-execution verification unavailable or failed.',
        input.actor,
        input.simulateZendeskUnavailable
      );
    }
  }

  if (persist) {
    writeStore(state);
  }
  return { ok: true, investigation };
}
