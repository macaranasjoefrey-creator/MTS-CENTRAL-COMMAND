'use client';

import { useState } from 'react';
import { AlertTriangle, RefreshCw, Send, Sparkles } from 'lucide-react';
import type { AiReasoningLogEntry } from '@/lib/mts/ai/logger';
import type { ProviderHealthStatus, ProviderPreference } from '@/lib/mts/ai/providers';
import type {
  DiagnosticProposal,
  EnrolledDevice,
  OperatorRole,
  TargetScope,
} from '@/lib/mts/types';
import { formatUtcTime } from '@/lib/utils';

interface DiagnosticsPanelProps {
  organizationId: string;
  devices: EnrolledDevice[];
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

export function DiagnosticsPanel({
  organizationId,
  devices,
  initialDeviceId,
  initialProviders,
  initialReasoningLogs,
  actorRole,
  onQueueAiProposal,
}: DiagnosticsPanelProps) {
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

  return (
    <section aria-labelledby="diagnostics-heading" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="diagnostics-heading" className="font-display text-xl font-semibold text-slate-900">
            OpenCode & Intelligent Diagnostic Runtime
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Multi-provider diagnostic reasoning (OpenCode, Ollama, Hosted Gemini) with strict schema validation and policy gating.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshProviders()}
          disabled={probing}
          className="inline-flex min-h-[40px] items-center gap-2 self-start whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${probing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Probe AI Runtimes</span>
        </button>
      </div>

      {/* Live AI Provider Health Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {providers.map((p) => (
          <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="font-medium text-slate-900">{p.label}</div>
              <span
                className={`text-xs font-semibold ${
                  p.available ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {p.available ? 'Ready' : 'Offline'}
              </span>
            </div>
            <div className="mt-1 font-mono text-xs text-slate-500">
              {p.endpoint}
              {p.latencyMs !== null && (
                <>
                  {' '}
                  <span aria-hidden="true">·</span>{' '}
                  <span className="tabular-nums">{p.latencyMs}ms</span>
                </>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-600">{p.detail}</p>
            {p.models.length > 0 && (
              <div className="mt-1.5 font-mono text-xs text-slate-800">
                Models: {p.models.join(', ')}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleAnalyze}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="diag-device" className="block text-xs font-medium text-slate-600">
                Target Endpoint
              </label>
              <select
                id="diag-device"
                value={effectiveDeviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.hostname} ({d.osVersion})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="diag-provider" className="block text-xs font-medium text-slate-600">
                Provider Routing
              </label>
              <select
                id="diag-provider"
                value={providerPreference}
                onChange={(e) => setProviderPreference(e.target.value as ProviderPreference)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="auto">Auto Failover (OpenCode → Ollama → Gemini)</option>
                <option value="opencode">Pin: OpenCode Server (localhost:4096)</option>
                <option value="ollama">Pin: Ollama Direct (localhost:11434)</option>
                <option value="gemini">Pin: Hosted Gemini Fallback</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="diag-symptom" className="block text-xs font-medium text-slate-600">
              Incident Symptom
            </label>
            <textarea
              id="diag-symptom"
              rows={2}
              value={symptom}
              onChange={(e) => setSymptom(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="diag-log" className="block text-xs font-medium text-slate-600">
              Windows Event / Diagnostic Log Excerpt (Redacted Automatically)
            </label>
            <textarea
              id="diag-log"
              rows={5}
              value={diagnosticLog}
              onChange={(e) => setDiagnosticLog(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <button
            type="submit"
            disabled={analyzing || !effectiveDeviceId}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{analyzing ? 'Running Diagnostic Adapter…' : 'Generate Structured Proposal'}</span>
          </button>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h3 className="text-base font-semibold text-slate-900">
            Structured Contract & Policy Gate Output
          </h3>

          {errorMessage && (
            <div className="mt-4 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>{errorMessage}</div>
            </div>
          )}

          {!errorMessage && !proposal && (
            <p className="mt-4 text-sm text-slate-600">
              Submit endpoint telemetry to run the MTS AI adapter. Responses are validated against{' '}
              <code className="font-mono text-xs">diagnosticContractSchema</code> and evaluated by{' '}
              <code className="font-mono text-xs">evaluateExecutionPolicy()</code> before any task can queue.
            </p>
          )}

          {proposal && (
            <div className="mt-4 space-y-3.5 text-sm">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500">
                <span>{proposal.incidentId}</span>
                <span aria-hidden="true">·</span>
                <span>{proposal.correlationId}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {proposal.runtimeProvider}/{proposal.modelId}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{proposal.durationMs}ms</span>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500">Identified Issue</div>
                <p className="mt-0.5 text-slate-900">{proposal.summary}</p>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500">Probable Root Cause</div>
                <p className="mt-0.5 text-slate-700">{proposal.probableCause}</p>
              </div>

              {proposal.evidence.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-slate-500">Supporting Evidence</div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-slate-700">
                    {proposal.evidence.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="text-xs font-medium text-slate-500">Approved Module</div>
                  <p className="mt-0.5 font-mono text-xs text-slate-900">
                    {proposal.recommendedModuleId ?? 'None — Escalate to Human'}
                  </p>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-500">Confidence</div>
                  <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-900">
                    {Math.round(proposal.confidence * 100)}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="text-xs font-medium text-slate-500">Verification Method</div>
                  <p className="mt-0.5 text-xs text-slate-700">{proposal.verificationMethod}</p>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-500">Recovery Procedure</div>
                  <p className="mt-0.5 text-xs text-slate-700">{proposal.recoveryProcedure}</p>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">
                  Policy Gate ({proposal.policyGateStatus.replaceAll('_', ' ')}):{' '}
                </span>
                {proposal.policyGateReason}
              </div>

              {proposal.recommendedModuleId && (
                <button
                  type="button"
                  disabled={queuing || actorRole === 'viewer'}
                  onClick={() => void handleSubmitProposal()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {queuing
                      ? 'Submitting…'
                      : proposal.requiresHumanApproval
                        ? 'Submit to Human Approval Queue'
                        : 'Dispatch Approved Remediation'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Separated AI Reasoning Correlation Log */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            AI Reasoning Correlation Log (Separated from Execution Audit)
          </h3>
        </div>
        {reasoningLogs.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            No AI reasoning requests recorded in this session yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 font-medium text-slate-600">
                  <th className="px-4 py-2.5">Time</th>
                  <th className="px-4 py-2.5">Correlation ID</th>
                  <th className="px-4 py-2.5">Provider / Model</th>
                  <th className="px-4 py-2.5 text-right">Duration</th>
                  <th className="px-4 py-2.5">Validation</th>
                  <th className="px-4 py-2.5">Policy Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reasoningLogs.map((log) => (
                  <tr key={log.request_id}>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono tabular-nums text-slate-500">
                      {formatUtcTime(log.created_at, true)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-800">
                      {log.correlation_id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-700">
                      {log.provider}/{log.model}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {log.duration_ms}ms
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-900">
                      {log.validation_outcome}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-700">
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
