'use client';

import { useMemo, useState } from 'react';
import { Check, OctagonAlert, Play, ShieldAlert, X } from 'lucide-react';
import type {
  AutomationModule,
  AutomationTask,
  DeviceGroup,
  EnrolledDevice,
  Facility,
  OperatorRole,
  TargetScope,
} from '@/lib/mts/types';

interface AutomationPanelProps {
  organizationId: string;
  devices: EnrolledDevice[];
  groups: DeviceGroup[];
  facilities: Facility[];
  modules: AutomationModule[];
  tasks: AutomationTask[];
  actorRole: OperatorRole;
  onDispatchTask: (payload: {
    moduleId: string;
    targetScope: TargetScope;
    targetId: string;
    parameters: Record<string, string>;
  }) => Promise<void>;
  onTaskDecision: (
    taskId: string,
    decision: 'approve' | 'reject' | 'cancel' | 'complete' | 'fail'
  ) => Promise<void>;
}

const RISK_LABEL: Record<number, string> = {
  1: 'Level 1 · Read Only',
  2: 'Level 2 · Low Risk',
  3: 'Level 3 · Privileged',
  4: 'Level 4 · High Risk',
};

export function AutomationPanel({
  devices,
  groups,
  facilities,
  modules,
  tasks,
  actorRole,
  onDispatchTask,
  onTaskDecision,
}: AutomationPanelProps) {
  const [targetScope, setTargetScope] = useState<TargetScope>('device');
  const [selectedModuleId, setSelectedModuleId] = useState<string>(modules[0]?.id ?? '');
  const [selectedTargetId, setSelectedTargetId] = useState<string>(devices[0]?.id ?? '');
  const [queueFilter, setQueueFilter] = useState<'all' | 'pending_approval' | 'queued' | 'completed'>('all');
  const [paramInput, setParamInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const scopeTargets = useMemo(() => {
    if (targetScope === 'device') {
      return devices.map((d) => ({ id: d.id, label: `${d.hostname} (${d.ipAddress})` }));
    }
    if (targetScope === 'group') {
      return groups.map((g) => ({
        id: g.id,
        label: `${g.name} (${g.deviceIds.length} endpoints)`,
      }));
    }
    return facilities.map((f) => ({ id: f.id, label: `${f.name} (${f.code})` }));
  }, [targetScope, devices, groups, facilities]);

  const effectiveTargetId = useMemo(() => {
    if (scopeTargets.some((t) => t.id === selectedTargetId)) return selectedTargetId;
    return scopeTargets[0]?.id ?? '';
  }, [scopeTargets, selectedTargetId]);

  const activeModule = useMemo(
    () => modules.find((m) => m.id === selectedModuleId) ?? modules[0],
    [modules, selectedModuleId]
  );

  const policyPreview = useMemo(() => {
    if (!activeModule) return 'Select an approved module.';
    if (actorRole === 'viewer') return 'Blocked: Viewer role is read-only.';
    if (activeModule.riskLevel === 4) {
      return 'Requires explicit administrator approval before dispatch (Risk Level 4).';
    }
    if (activeModule.riskLevel === 3 && (targetScope !== 'device' || actorRole !== 'admin')) {
      return 'Queued for human administrator approval (bulk scope or non-admin Level 3 request).';
    }
    return `Auto-authorized under ${RISK_LABEL[activeModule.riskLevel]} for single-scope dispatch.`;
  }, [activeModule, actorRole, targetScope]);

  const filteredTasks = useMemo(() => {
    if (queueFilter === 'all') return tasks;
    return tasks.filter((t) => t.status === queueFilter);
  }, [tasks, queueFilter]);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModule || !effectiveTargetId) return;
    setSubmitting(true);
    try {
      await onDispatchTask({
        moduleId: activeModule.id,
        targetScope,
        targetId: effectiveTargetId,
        parameters: paramInput.trim() ? { argument: paramInput.trim() } : {},
      });
      setParamInput('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="automation-heading" className="space-y-6">
      <div>
        <h2 id="automation-heading" className="font-display text-xl font-semibold text-slate-900">
          Policy-Gated Automation & Approvals
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Dispatch deterministic automation modules across individual workstations, groups, or facilities.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Dispatch Form */}
        <form
          onSubmit={handleDispatch}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5"
        >
          <h3 className="text-base font-semibold text-slate-900">Dispatch Automation Task</h3>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-600">Execution Scope</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {(['device', 'group', 'facility'] as const).map((scope) => (
                <button
                  key={scope}
                  type="button"
                  onClick={() => setTargetScope(scope)}
                  className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    targetScope === scope
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {scope}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="target-entity" className="block text-xs font-medium text-slate-600">
              Target {targetScope}
            </label>
            <select
              id="target-entity"
              value={effectiveTargetId}
              onChange={(e) => setSelectedTargetId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {scopeTargets.length === 0 ? (
                <option value="">No targets available in organization</option>
              ) : (
                scopeTargets.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="module-select" className="block text-xs font-medium text-slate-600">
              Approved Automation Module
            </label>
            <select
              id="module-select"
              value={activeModule?.id ?? ''}
              onChange={(e) => setSelectedModuleId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {modules.map((mod) => (
                <option key={mod.id} value={mod.id}>
                  [{RISK_LABEL[mod.riskLevel]}] {mod.name}
                </option>
              ))}
            </select>
          </div>

          {activeModule && (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-700">
              <div className="font-medium text-slate-900">
                {activeModule.id} <span aria-hidden="true">·</span> v{activeModule.version}{' '}
                <span aria-hidden="true">·</span> {activeModule.requiredPrivilege}
              </div>
              <p className="text-slate-600">{activeModule.description}</p>
              <div className="pt-1 text-slate-700">
                <span className="font-medium">Recovery:</span> {activeModule.recoveryProcedure}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="task-param" className="block text-xs font-medium text-slate-600">
              Execution Parameter (optional)
            </label>
            <input
              id="task-param"
              type="text"
              value={paramInput}
              onChange={(e) => setParamInput(e.target.value)}
              placeholder="e.g., queueName=SEA-CLN-RX-HP02"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700">
            <span className="font-semibold text-slate-900">Policy Evaluation: </span>
            {policyPreview}
          </div>

          <button
            type="submit"
            disabled={submitting || !effectiveTargetId || actorRole === 'viewer'}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Validating Policy…' : 'Submit Task to Policy Gate'}</span>
          </button>
        </form>

        {/* Task Execution & Approval Queue */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              Execution & Approval Queue
            </h3>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'pending_approval', label: 'Pending Approval' },
                  { id: 'queued', label: 'Queued' },
                  { id: 'completed', label: 'Completed' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQueueFilter(tab.id)}
                  className={`min-h-[30px] whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    queueFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No automation tasks match the selected state filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredTasks.map((task) => {
                const statusColor =
                  task.status === 'completed'
                    ? 'text-emerald-700'
                    : task.status === 'pending_approval'
                      ? 'text-amber-700'
                      : task.status === 'rejected' || task.status === 'failed' || task.status === 'cancelled'
                        ? 'text-red-700'
                        : 'text-blue-700';

                return (
                  <div key={task.id} className="space-y-3 py-4 first:pt-1 last:pb-1">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono tabular-nums">{task.id}</span>
                          <span aria-hidden="true">·</span>
                          <span>{RISK_LABEL[task.riskLevel]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{task.origin.replace('_', ' ')}</span>
                        </div>
                        <div className="mt-1 font-medium text-slate-900">{task.moduleName}</div>
                        <div className="mt-0.5 text-xs text-slate-600">
                          Target: {task.targetLabel} <span aria-hidden="true">·</span> Requested by{' '}
                          {task.requestedBy}
                        </div>
                      </div>

                      <div className={`shrink-0 text-xs font-semibold uppercase tracking-wide ${statusColor}`}>
                        {task.status.replace('_', ' ')}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600">{task.policyReason}</p>
                    {task.resultSummary && (
                      <p className="font-mono text-xs text-slate-800">{task.resultSummary}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      {task.status === 'pending_approval' && (
                        <>
                          <button
                            type="button"
                            disabled={actorRole !== 'admin'}
                            onClick={() => void onTaskDecision(task.id, 'approve')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Approve Dispatch</span>
                          </button>
                          <button
                            type="button"
                            disabled={actorRole !== 'admin'}
                            onClick={() => void onTaskDecision(task.id, 'reject')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}

                      {task.status === 'queued' && (
                        <>
                          <button
                            type="button"
                            disabled={actorRole === 'viewer'}
                            onClick={() => void onTaskDecision(task.id, 'complete')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-45"
                          >
                            <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                            <span>Verify Pass & Close Zendesk</span>
                          </button>
                          <button
                            type="button"
                            disabled={actorRole === 'viewer'}
                            onClick={() => void onTaskDecision(task.id, 'fail')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-45"
                          >
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Verify Fail & Escalate</span>
                          </button>
                          <button
                            type="button"
                            disabled={actorRole === 'viewer'}
                            onClick={() => void onTaskDecision(task.id, 'cancel')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-45"
                          >
                            <OctagonAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Emergency Stop</span>
                          </button>
                        </>
                      )}

                      {actorRole !== 'admin' && task.status === 'pending_approval' && (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          Switch role to Admin to approve Level 3/4 operations.
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
