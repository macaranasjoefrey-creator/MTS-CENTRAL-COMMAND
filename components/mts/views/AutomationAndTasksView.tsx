'use client';

import { useMemo, useState } from 'react';
import { CheckSquare, FolderGit2, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import type {
  AutomationModule,
  AutomationTask,
  DeviceGroup,
  EnrolledDevice,
  Facility,
  OperatorRole,
  TargetScope,
} from '@/lib/mts/types';
import { AutomationCard, ConfirmationDialog, TaskCard } from '../ui/DomainCards';
import { ModalDialog } from '../ui/ModalDialog';
import { PageHeader } from '../ui/PageHeader';
import { FilterBar, SearchBar } from '../ui/SearchAndFilter';
import { EmptyState } from '../ui/States';
import { StatusBadge } from '../ui/StatusBadge';

export type AutomationSubMode =
  | 'automation'
  | 'automation-library'
  | 'tasks'
  | 'approvals'
  | 'execution-history'
  | 'policies';

interface AutomationAndTasksViewProps {
  mode: AutomationSubMode;
  devices: EnrolledDevice[];
  groups: DeviceGroup[];
  facilities: Facility[];
  modules: AutomationModule[];
  tasks: AutomationTask[];
  actorRole: OperatorRole;
  globalSearch: string;
  preselectedDeviceId?: string | null;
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
  onToggleModuleApproved: (moduleId: string, isApproved: boolean) => Promise<void>;
}

const RISK_LABEL: Record<number, string> = {
  1: 'Level 1 · Read Only',
  2: 'Level 2 · Low Risk',
  3: 'Level 3 · Privileged',
  4: 'Level 4 · High Risk',
};

export function AutomationAndTasksView({
  mode,
  devices,
  groups,
  facilities,
  modules,
  tasks,
  actorRole,
  globalSearch,
  preselectedDeviceId,
  onDispatchTask,
  onTaskDecision,
  onToggleModuleApproved,
}: AutomationAndTasksViewProps) {
  const [selectedModuleId, setSelectedModuleId] = useState<string>(modules[0]?.id ?? '');
  const [targetScope, setTargetScope] = useState<TargetScope>('device');
  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    preselectedDeviceId || devices[0]?.id || ''
  );
  const [paramInput, setParamInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [localSearch, setLocalSearch] = useState('');
  const [inspectedModule, setInspectedModule] = useState<AutomationModule | null>(null);
  const [confirmDecision, setConfirmDecision] = useState<{
    taskId: string;
    decision: 'approve' | 'reject' | 'cancel' | 'complete' | 'fail';
  } | null>(null);

  const combinedSearch = (localSearch || globalSearch).trim().toLowerCase();

  const scopeTargets = useMemo(() => {
    if (targetScope === 'device') {
      return devices.map((d) => ({
        id: d.id,
        label: `${d.hostname} (${d.ipAddress})`,
        count: 1,
      }));
    }
    if (targetScope === 'group') {
      return groups.map((g) => ({
        id: g.id,
        label: `${g.name} (${g.deviceIds.length} endpoints)`,
        count: g.deviceIds.length,
      }));
    }
    return facilities.map((f) => ({
      id: f.id,
      label: `${f.name} (${f.code})`,
      count: devices.filter((d) => d.facilityId === f.id).length,
    }));
  }, [targetScope, devices, groups, facilities]);

  const effectiveTargetId = scopeTargets.some((t) => t.id === selectedTargetId)
    ? selectedTargetId
    : scopeTargets[0]?.id ?? '';

  const selectedTargetInfo = scopeTargets.find((t) => t.id === effectiveTargetId);
  const activeModule = modules.find((m) => m.id === selectedModuleId) ?? modules[0];

  const policyPreview = useMemo(() => {
    if (!activeModule) return { allowed: false, text: 'Select a valid automation module.' };
    if (!activeModule.isApproved) {
      return { allowed: false, text: 'Blocked: This module is currently disabled by policy.' };
    }
    if (actorRole === 'viewer') {
      return { allowed: false, text: 'Blocked: Viewer role has read-only permissions.' };
    }
    if (activeModule.riskLevel === 4) {
      return {
        allowed: true,
        requiresApproval: true,
        text: 'Risk Level 4: Queued in Human Approval Queue before execution.',
      };
    }
    if (activeModule.riskLevel === 3 && (targetScope !== 'device' || actorRole !== 'admin')) {
      return {
        allowed: true,
        requiresApproval: true,
        text: 'Bulk or Technician Risk Level 3: Requires Administrator approval.',
      };
    }
    return {
      allowed: true,
      requiresApproval: false,
      text: `Auto-authorized under ${RISK_LABEL[activeModule.riskLevel]} for ${targetScope} scope.`,
    };
  }, [activeModule, actorRole, targetScope]);

  const filteredModules = useMemo(() => {
    return modules.filter((m) => {
      if (mode === 'policies' && m.category !== 'configuration' && m.riskLevel < 3) return false;
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (combinedSearch) {
        const hay = `${m.id} ${m.name} ${m.description} ${m.category}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [modules, mode, categoryFilter, combinedSearch]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (mode === 'approvals' && t.status !== 'pending_approval') return false;
      if (
        mode === 'execution-history' &&
        t.status !== 'completed' &&
        t.status !== 'failed' &&
        t.status !== 'cancelled' &&
        t.status !== 'rejected'
      ) {
        return false;
      }
      if (combinedSearch) {
        const hay = `${t.id} ${t.moduleName} ${t.targetLabel} ${t.requestedBy}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [tasks, mode, combinedSearch]);

  const handleSubmitDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModule || !effectiveTargetId || !policyPreview.allowed) return;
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

  const handleConfirmDecision = async () => {
    if (!confirmDecision) return;
    await onTaskDecision(confirmDecision.taskId, confirmDecision.decision);
    setConfirmDecision(null);
  };

  if (mode === 'automation-library' || mode === 'policies') {
    const categories = [
      { id: 'all', label: 'All Categories' },
      { id: 'printers', label: 'Printer Provisioning' },
      { id: 'software', label: 'Software Deployment' },
      { id: 'drivers', label: 'Driver Management' },
      { id: 'configuration', label: 'Configuration Verification' },
      { id: 'diagnostics', label: 'System Diagnostics' },
      { id: 'recovery', label: 'Recovery Procedures' },
      { id: 'm365', label: 'M365 / OneDrive / SharePoint' },
      { id: 'inventory', label: 'Hardware Inventory' },
    ];

    return (
      <section className="space-y-5">
        <PageHeader
          sectionLabel="Automation Management"
          title={
            mode === 'policies'
              ? 'Configuration Policies & Risk Gates'
              : 'Approved Automation Library'
          }
          description={
            mode === 'policies'
              ? 'Governance rules, Risk Level 1–4 privilege thresholds, and signed configuration baselines.'
              : 'Deterministic PowerShell and Windows Native API modules with explicit preconditions, validation, and recovery.'
          }
        />

        <FilterBar>
          <SearchBar
            value={localSearch}
            onChange={setLocalSearch}
            placeholder="Search automation modules…"
            className="w-full sm:w-[240px]"
          />
          <select
            aria-label="Filter by module category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#17324F]"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </FilterBar>

        {filteredModules.length === 0 ? (
          <EmptyState
            icon={FolderGit2}
            title="No automation modules match filter"
            description="Select another category or clear the search query."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredModules.map((mod) => (
              <AutomationCard
                key={mod.id}
                mod={mod}
                actorRole={actorRole}
                onViewDetails={setInspectedModule}
                onDeploy={(m) => {
                  setSelectedModuleId(m.id);
                  setInspectedModule(m);
                }}
                onToggleApproved={(m) => void onToggleModuleApproved(m.id, !m.isApproved)}
              />
            ))}
          </div>
        )}

        <ModalDialog
          open={Boolean(inspectedModule)}
          onClose={() => setInspectedModule(null)}
          title={inspectedModule?.name ?? ''}
          subtitle={inspectedModule ? `${inspectedModule.id} · v${inspectedModule.version}` : ''}
        >
          {inspectedModule && (
            <div className="space-y-4 text-xs">
              <p className="text-sm text-[#17324F]">{inspectedModule.description}</p>
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div>
                  <span className="text-[#718096]">Risk Classification</span>
                  <div className="mt-0.5 font-semibold text-[#17324F]">
                    {RISK_LABEL[inspectedModule.riskLevel]}
                  </div>
                </div>
                <div>
                  <span className="text-[#718096]">Privilege Context</span>
                  <div className="mt-0.5 font-mono font-semibold text-[#17324F]">
                    {inspectedModule.requiredPrivilege}
                  </div>
                </div>
              </div>
              <div>
                <h4 className="font-bold uppercase tracking-wide text-[#718096]">Preconditions</h4>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-[#17324F]">
                  {inspectedModule.preconditions.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-bold uppercase tracking-wide text-[#718096]">
                  Validation Procedure
                </h4>
                <p className="mt-1 text-[#17324F]">{inspectedModule.validationProcedure}</p>
              </div>
              <div>
                <h4 className="font-bold uppercase tracking-wide text-[#718096]">
                  Recovery / Rollback Procedure
                </h4>
                <p className="mt-1 text-[#17324F]">{inspectedModule.recoveryProcedure}</p>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-3">
                <button
                  type="button"
                  onClick={() => setInspectedModule(null)}
                  className="rounded-lg border border-[#E2E8F0] px-3.5 py-2 text-xs font-semibold text-[#17324F]"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={!inspectedModule.isApproved || actorRole === 'viewer' || !effectiveTargetId}
                  onClick={async () => {
                    await onDispatchTask({
                      moduleId: inspectedModule.id,
                      targetScope: 'device',
                      targetId: effectiveTargetId,
                      parameters: {},
                    });
                    setInspectedModule(null);
                  }}
                  className="rounded-lg bg-[#123B68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B315C] disabled:opacity-45"
                >
                  Dispatch to {devices.find((d) => d.id === effectiveTargetId)?.hostname ?? 'Target'}
                </button>
              </div>
            </div>
          )}
        </ModalDialog>
      </section>
    );
  }

  if (mode === 'approvals' || mode === 'tasks' || mode === 'execution-history') {
    const title =
      mode === 'approvals'
        ? 'Human Approval Queue'
        : mode === 'execution-history'
          ? 'Automation Execution History'
          : 'Task Execution Queue';
    const desc =
      mode === 'approvals'
        ? 'Risk Level 3 bulk operations, Risk Level 4 actions, and AI-gated remediation awaiting administrator authorization.'
        : mode === 'execution-history'
          ? 'Completed, failed, rejected, and cancelled automation runs synced with Verification Engine and Zendesk.'
          : 'Live execution timeline, verification checkpoints, and emergency stop controls.';

    return (
      <section className="space-y-5">
        <PageHeader sectionLabel="Automation & Governance" title={title} description={desc} />

        <FilterBar>
          <SearchBar
            value={localSearch}
            onChange={setLocalSearch}
            placeholder="Filter by task ID, module, target, requester…"
            className="w-full sm:w-[280px]"
          />
          <div className="text-xs font-medium text-[#718096]">
            Showing <span className="font-mono font-semibold text-[#17324F]">{filteredTasks.length}</span>{' '}
            record(s)
          </div>
        </FilterBar>

        {filteredTasks.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title={
              mode === 'approvals' ? 'No pending approvals' : 'No matching automation tasks'
            }
            description={
              mode === 'approvals'
                ? 'All policy-gated operations have been reviewed.'
                : 'Dispatch an automation task or adjust your filter query.'
            }
          />
        ) : (
          <div className="space-y-3">
            {filteredTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                actorRole={actorRole}
                onDecision={(taskId, decision) => {
                  if (decision === 'reject' || decision === 'cancel' || decision === 'fail') {
                    setConfirmDecision({ taskId, decision });
                  } else {
                    void onTaskDecision(taskId, decision);
                  }
                }}
              />
            ))}
          </div>
        )}

        <ConfirmationDialog
          open={Boolean(confirmDecision)}
          onClose={() => setConfirmDecision(null)}
          title={
            confirmDecision?.decision === 'cancel'
              ? 'Confirm Emergency Stop'
              : confirmDecision?.decision === 'fail'
                ? 'Mark Verification Failed & Escalate'
                : 'Reject Policy-Gated Task'
          }
          description="This action updates the immutable audit log and escalates or closes the correlated Zendesk incident accordingly."
          confirmLabel="Confirm Action"
          variant="danger"
          onConfirm={() => void handleConfirmDecision()}
        />
      </section>
    );
  }

  /* Centralized Task Dispatch + Live Queue (`mode === 'automation'`) */
  return (
    <section className="space-y-6">
      <PageHeader
        sectionLabel="Workspace"
        title="Centralized Task Dispatch"
        description="Preview target impact, Risk Level authorization, and approval status before dispatching approved modules."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <form
          onSubmit={handleSubmitDispatch}
          className="space-y-4 rounded-[12px] border border-[#E2E8F0] bg-white p-5 xl:col-span-5"
        >
          <h2 className="font-display text-base font-semibold text-[#17324F]">
            Configure Dispatch Scope
          </h2>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#718096]">Target Scope</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F4F7FA] p-1">
              {(['device', 'group', 'facility'] as const).map((scope) => (
                <button
                  key={scope}
                  type="button"
                  onClick={() => setTargetScope(scope)}
                  className={`min-h-[34px] rounded-md text-xs font-semibold capitalize transition-colors ${
                    targetScope === scope
                      ? 'bg-[#123B68] text-white'
                      : 'text-[#718096] hover:text-[#17324F]'
                  }`}
                >
                  {scope}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dispatch-target" className="block text-xs font-semibold text-[#718096]">
              Target {targetScope}
            </label>
            <select
              id="dispatch-target"
              value={effectiveTargetId}
              onChange={(e) => setSelectedTargetId(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#17324F]"
            >
              {scopeTargets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dispatch-module" className="block text-xs font-semibold text-[#718096]">
              Approved Automation Module
            </label>
            <select
              id="dispatch-module"
              value={activeModule?.id ?? ''}
              onChange={(e) => setSelectedModuleId(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#17324F]"
            >
              {modules.map((mod) => (
                <option key={mod.id} value={mod.id}>
                  [L{mod.riskLevel}] {mod.name} {!mod.isApproved ? '(Disabled)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dispatch-param" className="block text-xs font-semibold text-[#718096]">
              Execution Parameter (optional)
            </label>
            <input
              id="dispatch-param"
              type="text"
              value={paramInput}
              onChange={(e) => setParamInput(e.target.value)}
              placeholder="e.g., queueName=SEA-CLN-RX-HP02"
              className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 font-mono text-xs text-[#17324F]"
            />
          </div>

          {/* Pre-Dispatch Scope & Risk Preview */}
          {activeModule && (
            <div className="space-y-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#17324F]">Pre-Dispatch Policy Preview</span>
                <StatusBadge
                  label={
                    policyPreview.allowed
                      ? policyPreview.requiresApproval
                        ? 'Approval Required'
                        : 'Auto Authorized'
                      : 'Blocked'
                  }
                  tone={
                    !policyPreview.allowed
                      ? 'error'
                      : policyPreview.requiresApproval
                        ? 'warning'
                        : 'success'
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-[#718096]">
                <div>
                  Affected Endpoints:{' '}
                  <span className="font-mono font-semibold text-[#17324F]">
                    {selectedTargetInfo?.count ?? 0}
                  </span>
                </div>
                <div>
                  Privilege:{' '}
                  <span className="font-mono font-semibold text-[#17324F]">
                    {activeModule.requiredPrivilege}
                  </span>
                </div>
              </div>
              <p className="text-[#17324F]">{policyPreview.text}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !effectiveTargetId || !policyPreview.allowed}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#123B68] px-4 text-sm font-semibold text-white hover:bg-[#0B315C] disabled:opacity-45"
          >
            {policyPreview.requiresApproval ? (
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {submitting
                ? 'Evaluating Policy…'
                : policyPreview.requiresApproval
                  ? 'Submit for Administrator Approval'
                  : 'Dispatch Approved Task'}
            </span>
          </button>
        </form>

        <div className="space-y-4 xl:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#17324F]">
              Live Execution & Approval Queue
            </h2>
            <span className="font-mono text-xs text-[#718096]">{tasks.length} tasks</span>
          </div>
          {tasks.length === 0 ? (
            <EmptyState
              icon={Play}
              title="No tasks dispatched yet"
              description="Submit an approved module from the left panel to evaluate policy and queue execution."
            />
          ) : (
            <div className="space-y-3">
              {tasks.slice(0, 6).map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  actorRole={actorRole}
                  onDecision={(taskId, decision) => void onTaskDecision(taskId, decision)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
