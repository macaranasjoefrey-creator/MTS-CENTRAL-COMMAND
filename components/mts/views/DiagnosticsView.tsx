'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { AiReasoningLogEntry } from '@/lib/mts/ai/logger';
import type { ProviderHealthStatus, ProviderPreference } from '@/lib/mts/ai/providers';
import type {
  AutomationTask,
  DiagnosticProposal,
  EnrolledDevice,
  OperatorRole,
  TargetScope,
} from '@/lib/mts/types';
import { formatUtcTime } from '@/lib/utils';
import { MetricCard } from '../ui/MetricCard';
import { PageHeader } from '../ui/PageHeader';
import { StatusBadge } from '../ui/StatusBadge';

interface DiagnosticsViewProps {
  organizationId: string;
  devices: EnrolledDevice[];
  tasks: AutomationTask[];
  initialDeviceId?: string | null;
  initialProviders: ProviderHealthStatus[];
  initialReasoningLogs: AiReasoningLogEntry[];
  actorRole: OperatorRole;
  onQueueAiProposal: (payload: {
    moduleId: string;
    targetScope: TargetScope;
    targetId: string;
    parameters: Record<string, string>;
    origin: 'ai_proposal';
  }) => Promise<void>;
}

export function DiagnosticsView({
  organizationId,
  devices,
  tasks,
  initialDeviceId,
  initialProviders,
  initialReasoningLogs,
  actorRole,
  onQueueAiProposal,
}: DiagnosticsViewProps) {
  const [deviceId, setDeviceId] = useState<string>(initialDeviceId || devices[0]?.id || '');
  const [providerPreference, setProviderPreference] = useState<ProviderPreference>('auto');
  const [providers, setProviders] = useState<ProviderHealthStatus[]>(initialProviders);
  const [reasoningLogs, setReasoningLogs] = useState<AiReasoningLogEntry[]>(initialReasoningLogs);
  const [probing, setProbing] = useState(false);

  const [symptom, setSymptom] = useState(
    'Clinical labels stuck in Windows Print Spooler queue on SEA-NURSE-02; Spooler service unresponsive.'
  );
  const [diagnosticLog, setDiagnosticLog] = useState(
    'EventID 372 (PrintService): Document 184 failed to print on port IP_10.24.12.90.\nGet-Service Spooler -> Status: Running, CPU: 0%, QueueDepth: 14, Stalled SPL bytes: 204800.'
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [proposal, setProposal] = useState<DiagnosticProposal | null>(null);
  const [queuing, setQueuing] = useState(false);

  const effectiveDeviceId = devices.some((d) => d.id === deviceId)
    ? deviceId
    : devices[0]?.id ?? '';

  const aiTasks = tasks.filter((t) => t.origin === 'ai_proposal');
  const pendingAiCount = aiTasks.filter((t) => t.status === 'pending_approval').length;
  const resolvedAiCount = aiTasks.filter((t) => t.status === 'completed').length;

  const refreshProviders = async () => {
    setProbing(true);
    try {
      const res = await fetch('/api/v1/diagnostics/providers');
      if (res.ok) {
        const data = await res.json();
        setProviders(data.providers ?? []);
        setReasoningLogs(data.reasoningLogs ?? []);
      }
    } finally {
      setProbing(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveDeviceId) return;
    setAnalyzing(true);
    setErrorMessage(null);
    setProposal(null);

    try {
      const res = await fetch('/api/v1/diagnostics/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationId,
          deviceId: effectiveDeviceId,
          symptom,
          diagnosticLog,
          providerPreference,
        }),
      });
      const data = await res.json();
      await refreshProviders();
      if (!res.ok) {
        setErrorMessage(
          data.correlationId
            ? `[${data.correlationId}] ${data.error || 'Diagnostic analysis failed.'}`
            : data.error || 'Diagnostic analysis failed.'
        );
        return;
      }
      setProposal(data.proposal as DiagnosticProposal);
    } catch {
      setErrorMessage('Network error contacting /api/v1/diagnostics/analyze.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmitProposal = async () => {
    if (!proposal?.recommendedModuleId || !effectiveDeviceId) return;
    setQueuing(true);
    try {
      await onQueueAiProposal({
        moduleId: proposal.recommendedModuleId,
        targetScope: 'device',
        targetId: effectiveDeviceId,
        parameters: proposal.recommendedParameters,
        origin: 'ai_proposal',
      });
    } finally {
      setQueuing(false);
    }
  };

  const proposalStatusBadge = analyzing
    ? 'analyzing'
    : proposal
      ? proposal.policyGateStatus === 'blocked_unknown_module'
        ? 'escalation_required'
        : proposal.requiresHumanApproval
          ? 'awaiting_approval'
          : 'proposal_ready'
      : 'idle';

  return (
    <section className="space-y-6">
      <PageHeader
        sectionLabel="Intelligent Diagnostics & Remediation"
        title="OpenCode & Structured AI Diagnostics"
        description="AI produces strictly validated diagnostic proposals only. No AI output can execute directly on Windows endpoints without passing Policy Engine authorization."
        actions={
          <button
            type="button"
            onClick={() => void refreshProviders()}
            disabled={probing}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#17324F] hover:bg-[#F8FAFC] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Probe AI Runtimes</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={Bot}
          label="Active Investigations"
          value={reasoningLogs.length}
          description="Correlation-tracked AI diagnostic sessions"
          accent="navy"
        />
        <MetricCard
          icon={AlertTriangle}
          label="Detected Endpoint Issues"
          value={devices.filter((d) => d.connectionStatus !== 'online').length}
          description="Offline or degraded endpoints needing triage"
          accent="warning"
        />
        <MetricCard
          icon={ShieldAlert}
          label="Pending AI Remediation"
          value={pendingAiCount}
          description="AI proposals awaiting human administrator sign-off"
          accent="teal"
        />
        <MetricCard
          icon={CheckCircle2}
          label="Resolved AI Tasks"
          value={resolvedAiCount}
          description="Verified post-remediation completions"
          accent="success"
        />
      </div>

      {/* Live AI Provider Health */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {providers.map((p) => (
          <div key={p.id} className="rounded-[12px] border border-[#E2E8F0] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[#17324F]">{p.label}</div>
              <StatusBadge label={p.available ? 'Ready' : 'Offline'} tone={p.available ? 'success' : 'warning'} />
            </div>
            <div className="mt-1 font-mono text-xs text-[#718096]">
              {p.endpoint}
              {p.latencyMs !== null && ` · ${p.latencyMs}ms`}
            </div>
            <p className="mt-2 text-xs text-[#718096]">{p.detail}</p>
            {p.models.length > 0 && (
              <div className="mt-1.5 font-mono text-[11px] font-medium text-[#123B68]">
                Models: {p.models.join(', ')}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleAnalyze}
          className="space-y-4 rounded-[12px] border border-[#E2E8F0] bg-white p-5 lg:col-span-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#17324F]">
              Submit Endpoint Telemetry for Analysis
            </h2>
            <StatusBadge label={proposalStatusBadge} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="diag-device" className="block text-xs font-semibold text-[#718096]">
                Affected Device
              </label>
              <select
                id="diag-device"
                value={effectiveDeviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#17324F]"
              >
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.hostname} ({d.osVersion})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="diag-provider" className="block text-xs font-semibold text-[#718096]">
                Provider Routing
              </label>
              <select
                id="diag-provider"
                value={providerPreference}
                onChange={(e) => setProviderPreference(e.target.value as ProviderPreference)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#17324F]"
              >
                <option value="auto">Auto Failover (OpenCode → Ollama → Gemini)</option>
                <option value="opencode">Pin: OpenCode Server (localhost:4096)</option>
                <option value="ollama">Pin: Ollama Direct (localhost:11434)</option>
                <option value="gemini">Pin: Hosted Gemini Fallback</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="diag-symptom" className="block text-xs font-semibold text-[#718096]">
              Incident Symptom
            </label>
            <textarea
              id="diag-symptom"
              rows={2}
              value={symptom}
              onChange={(e) => setSymptom(e.target.value)}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-sm text-[#17324F]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="diag-log" className="block text-xs font-semibold text-[#718096]">
              Windows Event / Diagnostic Log Excerpt (Redacted Automatically)
            </label>
            <textarea
              id="diag-log"
              rows={5}
              value={diagnosticLog}
              onChange={(e) => setDiagnosticLog(e.target.value)}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 font-mono text-xs text-[#17324F]"
            />
          </div>

          <button
            type="submit"
            disabled={analyzing || !effectiveDeviceId}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#123B68] px-4 text-sm font-semibold text-white hover:bg-[#0B315C] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{analyzing ? 'Generating Structured Proposal…' : 'Generate AI Diagnostic Proposal'}</span>
          </button>
        </form>

        {/* Proposal Output Card (Clearly Labeled as Proposal, Distinct from Execution) */}
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#17324F]">
                AI Remediation Proposal (Non-Executing)
              </h2>
              <p className="text-[11px] text-[#718096]">
                Validated against diagnosticContractSchema & evaluated by Policy Engine
              </p>
            </div>
            {proposal && <StatusBadge label={proposal.policyGateStatus} />}
          </div>

          {errorMessage && (
            <div className="mt-4 flex items-start gap-3 rounded-lg border border-[#F6C8CC] bg-[#FCEBED] p-4 text-xs text-[#C63D46]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>{errorMessage}</div>
            </div>
          )}

          {!errorMessage && !proposal && (
            <p className="mt-4 text-xs leading-relaxed text-[#718096]">
              Submit endpoint symptoms and Windows Event logs to obtain a structured remediation
              proposal. Any recommended module must still pass{' '}
              <code className="font-mono text-[#17324F]">evaluateExecutionPolicy()</code> before entering
              the execution or human approval queue.
            </p>
          )}

          {proposal && (
            <div className="mt-4 space-y-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#718096]">
                <span className="font-semibold text-[#123B68]">{proposal.incidentId}</span>
                <span>·</span>
                <span>{proposal.correlationId}</span>
                <span>·</span>
                <span>
                  {proposal.runtimeProvider}/{proposal.modelId}
                </span>
                <span>·</span>
                <span className="tabular-nums">{proposal.durationMs}ms</span>
              </div>

              <div>
                <div className="font-semibold uppercase tracking-wide text-[#718096]">
                  Issue Summary
                </div>
                <p className="mt-0.5 text-sm font-medium text-[#17324F]">{proposal.summary}</p>
              </div>

              <div>
                <div className="font-semibold uppercase tracking-wide text-[#718096]">
                  Probable Root Cause
                </div>
                <p className="mt-0.5 text-[#17324F]">{proposal.probableCause}</p>
              </div>

              {proposal.evidence.length > 0 && (
                <div>
                  <div className="font-semibold uppercase tracking-wide text-[#718096]">
                    Evidence Summary
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#17324F]">
                    {proposal.evidence.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div>
                  <div className="text-[#718096]">Recommended Approved Module</div>
                  <div className="mt-0.5 font-mono font-semibold text-[#123B68]">
                    {proposal.recommendedModuleId ?? 'None — Escalate to Human'}
                  </div>
                </div>
                <div>
                  <div className="text-[#718096]">Confidence Score</div>
                  <div className="mt-0.5 font-mono font-bold tabular-nums text-[#17324F]">
                    {Math.round(proposal.confidence * 100)}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="font-semibold text-[#718096]">Verification Method</div>
                  <p className="mt-0.5 text-[#17324F]">{proposal.verificationMethod}</p>
                </div>
                <div>
                  <div className="font-semibold text-[#718096]">Recovery Procedure</div>
                  <p className="mt-0.5 text-[#17324F]">{proposal.recoveryProcedure}</p>
                </div>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[#17324F]">
                <span className="font-semibold">Policy Gate Assessment: </span>
                {proposal.policyGateReason}
              </div>

              {proposal.recommendedModuleId && (
                <button
                  type="button"
                  disabled={queuing || actorRole === 'viewer'}
                  onClick={() => void handleSubmitProposal()}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#168B8B] px-4 text-sm font-semibold text-white hover:bg-[#127474] disabled:opacity-45"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {queuing
                      ? 'Submitting…'
                      : proposal.requiresHumanApproval
                        ? 'Submit Proposal to Human Approval Queue'
                        : 'Queue Approved Remediation'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Separated AI Reasoning Correlation Log */}
      <div className="overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-white">
        <div className="border-b border-[#E2E8F0] px-5 py-3.5">
          <h2 className="font-display text-sm font-semibold text-[#17324F]">
            AI Reasoning Correlation Log (Isolated from Execution Audit)
          </h2>
        </div>
        {reasoningLogs.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-[#718096]">
            No AI reasoning sessions recorded in this runtime yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
                  <th className="px-4 py-2.5">Time</th>
                  <th className="px-4 py-2.5">Correlation ID</th>
                  <th className="px-4 py-2.5">Provider / Model</th>
                  <th className="px-4 py-2.5 text-right">Duration</th>
                  <th className="px-4 py-2.5">Validation</th>
                  <th className="px-4 py-2.5">Policy Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]/70">
                {reasoningLogs.map((log) => (
                  <tr key={log.request_id} className="hover:bg-[#F8FAFC]">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono tabular-nums text-[#718096]">
                      {formatUtcTime(log.created_at, true)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[#17324F]">
                      {log.correlation_id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[#17324F]">
                      {log.provider}/{log.model}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-[#17324F]">
                      {log.duration_ms}ms
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium text-[#17324F]">
                      {log.validation_outcome}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium text-[#123B68]">
                      {log.policy_outcome}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
