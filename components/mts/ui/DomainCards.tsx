'use client';

import {
  Activity,
  AlertTriangle,
  Check,
  Clock,
  Cpu,
  HardDrive,
  Monitor,
  Play,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AutomationModule,
  AutomationTask,
  EnrolledDevice,
  Facility,
  OperatorRole,
  ZendeskTicketRecord,
} from '@/lib/mts/types';
import { formatUtcDateTime, formatUtcTime } from '@/lib/utils';
import { ModalDialog } from './ModalDialog';
import { StatusBadge } from './StatusBadge';

/* ------------------------------------------------------------------ */
/* Device Card                                                        */
/* ------------------------------------------------------------------ */
interface DeviceCardProps {
  device: EnrolledDevice;
  facility?: Facility;
  groupName?: string;
  onInspect: (device: EnrolledDevice) => void;
  onRunDiagnostics: (deviceId: string) => void;
}

export function DeviceCard({
  device,
  facility,
  groupName,
  onInspect,
  onRunDiagnostics,
}: DeviceCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-[12px] border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-[#123B68]/40">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF3FC] text-[#123B68]">
              <Monitor className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold text-[#17324F]">
                {device.hostname}
              </div>
              <div className="truncate font-mono text-[11px] text-[#718096]">
                {device.ipAddress}
              </div>
            </div>
          </div>
          <StatusBadge label={device.connectionStatus} />
        </div>

        <div className="mt-3 space-y-1.5 text-xs text-[#718096]">
          <div className="truncate font-medium text-[#17324F]">{device.osVersion}</div>
          <div className="truncate">
            {facility?.name ?? device.facilityId}
            {groupName ? ` · ${groupName}` : ''}
          </div>
          <div className="truncate text-[11px]">
            {device.currentActivity ?? 'Idle · Policy Compliant'}
          </div>
        </div>
      </div>

      <div className="mt-4 border-t border-[#E2E8F0] pt-3">
        <div className="flex items-center justify-between text-[11px] text-[#718096]">
          <span className="font-mono tabular-nums">Disk {device.diskFreeGb} GB</span>
          <span className="font-mono tabular-nums">Printers {device.printersDetected}</span>
          <span className="font-mono tabular-nums">{formatUtcTime(device.lastHeartbeatAt, true)}</span>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onInspect(device)}
            className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#17324F] hover:bg-[#F4F7FA]"
          >
            Inspect
          </button>
          <button
            type="button"
            onClick={() => onRunDiagnostics(device.id)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#123B68] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B315C]"
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Diagnose</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Automation Card                                                    */
/* ------------------------------------------------------------------ */
interface AutomationCardProps {
  mod: AutomationModule;
  actorRole: OperatorRole;
  onViewDetails: (mod: AutomationModule) => void;
  onDeploy: (mod: AutomationModule) => void;
  onToggleApproved: (mod: AutomationModule) => void;
}

export function AutomationCard({
  mod,
  actorRole,
  onViewDetails,
  onDeploy,
  onToggleApproved,
}: AutomationCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded bg-[#E3F4F2] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#168B8B]">
            {mod.category}
          </span>
          <div className="flex items-center gap-1.5">
            <StatusBadge
              label={`Risk L${mod.riskLevel}`}
              tone={
                mod.riskLevel === 1
                  ? 'success'
                  : mod.riskLevel === 2
                    ? 'teal'
                    : mod.riskLevel === 3
                      ? 'warning'
                      : 'error'
              }
              showIcon={false}
            />
            <StatusBadge
              label={mod.isApproved ? 'Approved' : 'Disabled'}
              tone={mod.isApproved ? 'success' : 'neutral'}
            />
          </div>
        </div>

        <h3 className="mt-3 font-display text-base font-semibold text-[#17324F]">{mod.name}</h3>
        <div className="mt-0.5 font-mono text-[11px] text-[#718096]">
          {mod.id} · v{mod.version} · {mod.requiredPrivilege}
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[#718096]">{mod.description}</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {mod.supportedPlatforms.map((platform) => (
            <span
              key={platform}
              className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] text-[#17324F]"
            >
              {platform}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 border-t border-[#E2E8F0] pt-3">
        <div className="flex items-center justify-between text-[11px] text-[#718096]">
          <span>
            Last run:{' '}
            <span className="font-mono tabular-nums">
              {mod.lastExecutedAt ? formatUtcDateTime(mod.lastExecutedAt) : 'Not executed'}
            </span>
          </span>
          <span className="font-mono tabular-nums">{mod.timeoutSeconds}s TTL</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onViewDetails(mod)}
            className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#17324F] hover:bg-[#F4F7FA]"
          >
            View Details
          </button>
          <button
            type="button"
            disabled={!mod.isApproved || actorRole === 'viewer'}
            onClick={() => onDeploy(mod)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#123B68] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B315C] disabled:opacity-45"
          >
            <Play className="h-3 w-3" aria-hidden="true" />
            <span>Deploy</span>
          </button>
          {actorRole === 'admin' && (
            <button
              type="button"
              onClick={() => onToggleApproved(mod)}
              className="ml-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#718096] hover:text-[#17324F]"
            >
              {mod.isApproved ? 'Disable' : 'Approve'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Execution Timeline                                                 */
/* ------------------------------------------------------------------ */
export function ExecutionTimeline({ task }: { task: AutomationTask }) {
  const steps = [
    {
      label: 'Requested',
      done: true,
      detail: `${task.requestedBy} (${task.origin.replace('_', ' ')})`,
    },
    {
      label: 'Policy Gate',
      done: task.status !== 'rejected',
      pending: task.status === 'pending_approval',
      detail: task.approvedBy ? `Approved by ${task.approvedBy}` : 'Awaiting Admin Approval',
    },
    {
      label: 'Execution',
      done: task.status === 'completed' || task.status === 'failed',
      pending: task.status === 'queued' || task.status === 'running',
      failed: task.status === 'failed' || task.status === 'cancelled',
      detail:
        task.status === 'completed'
          ? `Completed (${task.durationSeconds ?? 12}s)`
          : task.status === 'failed'
            ? 'Execution Failed'
            : task.status === 'cancelled'
              ? 'Stopped by Operator'
              : 'Queued for Windows Agent',
    },
    {
      label: 'Verification & Zendesk',
      done: task.status === 'completed',
      failed: task.status === 'failed',
      detail:
        task.status === 'completed'
          ? 'Verified & Ticket Closed'
          : task.status === 'failed'
            ? 'Escalated to Human'
            : 'Pending Post-Check',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {steps.map((step) => (
        <div
          key={step.label}
          className={`rounded-lg border px-2.5 py-2 text-[11px] ${
            step.failed
              ? 'border-[#F6C8CC] bg-[#FCEBED] text-[#C63D46]'
              : step.pending
                ? 'border-[#F2DFAA] bg-[#FFF5D8] text-[#C18A16]'
                : step.done
                  ? 'border-[#C6E8D4] bg-[#E6F5EC] text-[#168653]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#718096]'
          }`}
        >
          <div className="font-semibold">{step.label}</div>
          <div className="mt-0.5 truncate opacity-90">{step.detail}</div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Task Card                                                          */
/* ------------------------------------------------------------------ */
interface TaskCardProps {
  task: AutomationTask;
  actorRole: OperatorRole;
  onDecision: (
    taskId: string,
    decision: 'approve' | 'reject' | 'cancel' | 'complete' | 'fail'
  ) => void;
}

export function TaskCard({ task, actorRole, onDecision }: TaskCardProps) {
  return (
    <div className="space-y-3 rounded-[12px] border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#718096]">
            <span className="font-mono font-semibold text-[#17324F]">{task.id}</span>
            <span>·</span>
            <span>Risk Level {task.riskLevel}</span>
            <span>·</span>
            <span className="capitalize">{task.origin.replace('_', ' ')}</span>
            <span>·</span>
            <span className="font-mono tabular-nums">{formatUtcDateTime(task.createdAt)}</span>
          </div>
          <div className="mt-1 font-display text-sm font-bold text-[#17324F]">
            {task.moduleName}
          </div>
          <div className="mt-0.5 text-xs text-[#718096]">
            Target: <span className="font-medium text-[#17324F]">{task.targetLabel}</span> ·
            Requested by {task.requestedBy}
          </div>
        </div>

        <StatusBadge label={task.status} />
      </div>

      <ExecutionTimeline task={task} />

      <p className="text-xs text-[#718096]">{task.policyReason}</p>
      {task.resultSummary && (
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#17324F]">
          {task.resultSummary}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {task.status === 'pending_approval' && (
          <>
            <button
              type="button"
              disabled={actorRole !== 'admin'}
              onClick={() => onDecision(task.id, 'approve')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#123B68] px-3 text-xs font-semibold text-white hover:bg-[#0B315C] disabled:opacity-45"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Approve Dispatch</span>
            </button>
            <button
              type="button"
              disabled={actorRole !== 'admin'}
              onClick={() => onDecision(task.id, 'reject')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#17324F] hover:bg-[#F4F7FA] disabled:opacity-45"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reject</span>
            </button>
            {actorRole !== 'admin' && (
              <span className="text-xs text-[#C18A16]">
                Admin role required to approve Level 3/4 operations.
              </span>
            )}
          </>
        )}

        {task.status === 'queued' && (
          <>
            <button
              type="button"
              disabled={actorRole === 'viewer'}
              onClick={() => onDecision(task.id, 'complete')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#C6E8D4] bg-[#E6F5EC] px-3 text-xs font-semibold text-[#168653] hover:bg-[#d7efe1] disabled:opacity-45"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Verify Pass & Sync Zendesk</span>
            </button>
            <button
              type="button"
              disabled={actorRole === 'viewer'}
              onClick={() => onDecision(task.id, 'fail')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#F2DFAA] bg-[#FFF5D8] px-3 text-xs font-semibold text-[#C18A16] hover:bg-[#f9ebc4] disabled:opacity-45"
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Verify Fail & Escalate</span>
            </button>
            <button
              type="button"
              disabled={actorRole === 'viewer'}
              onClick={() => onDecision(task.id, 'cancel')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#F6C8CC] bg-[#FCEBED] px-3 text-xs font-semibold text-[#C63D46] hover:bg-[#f8dce0] disabled:opacity-45"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Emergency Stop</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Incident Card                                                      */
/* ------------------------------------------------------------------ */
export function IncidentCard({
  ticket,
  onInspect,
}: {
  ticket: ZendeskTicketRecord;
  onInspect?: (ticket: ZendeskTicketRecord) => void;
}) {
  return (
    <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#718096]">
            <span className="font-semibold text-[#123B68]">{ticket.externalTicketId}</span>
            <span>·</span>
            <span>{ticket.issueCategory ?? 'Automation Verification'}</span>
          </div>
          <h4 className="mt-1 truncate text-sm font-semibold text-[#17324F]">{ticket.subject}</h4>
        </div>
        <StatusBadge label={ticket.status} />
      </div>

      <p className="mt-2 line-clamp-2 text-xs text-[#718096]">{ticket.verificationResult}</p>

      <div className="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-2.5 text-[11px] text-[#718096]">
        <span>Assignee: {ticket.assignedTechnician ?? 'MTS Automation'}</span>
        {onInspect && (
          <button
            type="button"
            onClick={() => onInspect(ticket)}
            className="font-semibold text-[#123B68] hover:text-[#168B8B]"
          >
            Inspect Ticket →
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Confirmation / Approval Modal                                      */
/* ------------------------------------------------------------------ */
interface ConfirmationDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  variant?: 'primary' | 'danger';
  busy?: boolean;
  onConfirm: () => void;
}

export function ConfirmationDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  variant = 'primary',
  busy = false,
  onConfirm,
}: ConfirmationDialogProps) {
  return (
    <ModalDialog open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs text-[#17324F]">
          <AlertTriangle
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              variant === 'danger' ? 'text-[#C63D46]' : 'text-[#C18A16]'
            }`}
            aria-hidden="true"
          />
          <p className="leading-relaxed">{description}</p>
        </div>

        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-lg border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#17324F] hover:bg-[#F4F7FA]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold text-white disabled:opacity-50 ${
              variant === 'danger'
                ? 'bg-[#C63D46] hover:bg-[#a9323a]'
                : 'bg-[#123B68] hover:bg-[#0B315C]'
            }`}
          >
            {busy ? 'Processing…' : confirmLabel}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}

/* ------------------------------------------------------------------ */
/* Device Detail Drawer / Panel                                       */
/* ------------------------------------------------------------------ */
interface DeviceDetailPanelProps {
  device: EnrolledDevice | null;
  facility?: Facility;
  deviceTasks: AutomationTask[];
  actorRole: OperatorRole;
  onClose: () => void;
  onHeartbeat: (deviceId: string) => Promise<void>;
  onQuickInventory: (deviceId: string) => Promise<void>;
  onRunDiagnostics: (deviceId: string) => void;
  onOpenAutomation: (deviceId: string) => void;
}

export function DeviceDetailPanel({
  device,
  facility,
  deviceTasks,
  actorRole,
  onClose,
  onHeartbeat,
  onQuickInventory,
  onRunDiagnostics,
  onOpenAutomation,
}: DeviceDetailPanelProps) {
  if (!device) return null;

  return (
    <ModalDialog
      open={Boolean(device)}
      onClose={onClose}
      title={device.hostname}
      subtitle={`${device.osVersion} · ${facility?.name ?? device.facilityId}`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <div className="flex items-center gap-2.5">
            <StatusBadge label={device.connectionStatus} />
            <span className="font-mono text-xs text-[#718096]">{device.ipAddress}</span>
          </div>
          <div className="font-mono text-xs text-[#718096]">
            Heartbeat: <span className="tabular-nums">{formatUtcDateTime(device.lastHeartbeatAt)}</span>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 rounded-lg border border-[#E2E8F0] p-4 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-[#718096]">Hardware ID</dt>
            <dd className="mt-1 truncate font-mono font-semibold text-[#17324F]">
              {device.hardwareFingerprint}
            </dd>
          </div>
          <div>
            <dt className="text-[#718096]">Agent Version</dt>
            <dd className="mt-1 font-mono font-semibold text-[#17324F]">{device.agentVersion}</dd>
          </div>
          <div>
            <dt className="text-[#718096]">CPU</dt>
            <dd className="mt-1 flex items-center gap-1 font-semibold text-[#17324F]">
              <Cpu className="h-3.5 w-3.5 text-[#168B8B]" aria-hidden="true" />
              <span className="truncate">{device.cpuModel}</span>
            </dd>
          </div>
          <div>
            <dt className="text-[#718096]">Memory / Free Disk</dt>
            <dd className="mt-1 font-mono font-semibold tabular-nums text-[#17324F]">
              {device.memoryGb} GB RAM · {device.diskFreeGb} GB free
            </dd>
          </div>
          <div>
            <dt className="text-[#718096]">Detected Printers</dt>
            <dd className="mt-1 flex items-center gap-1 font-mono font-semibold tabular-nums text-[#17324F]">
              <Printer className="h-3.5 w-3.5 text-[#123B68]" aria-hidden="true" />
              <span>{device.printersDetected}</span>
            </dd>
          </div>
          <div>
            <dt className="text-[#718096]">Pending Windows Updates</dt>
            <dd className="mt-1 font-mono font-semibold tabular-nums text-[#17324F]">
              {device.pendingUpdates}
            </dd>
          </div>
        </dl>

        {/* Action Strip */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void onHeartbeat(device.id)}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#17324F] hover:bg-[#F4F7FA]"
          >
            <Clock className="h-4 w-4 text-[#168B8B]" aria-hidden="true" />
            <span>Ping Agent Heartbeat</span>
          </button>

          <button
            type="button"
            disabled={actorRole === 'viewer'}
            onClick={() => void onQuickInventory(device.id)}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#123B68] px-3 text-xs font-semibold text-white hover:bg-[#0B315C] disabled:opacity-45"
          >
            <HardDrive className="h-4 w-4" aria-hidden="true" />
            <span>Run Level 1 Inventory</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onRunDiagnostics(device.id);
              onClose();
            }}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[#BBE4E0] bg-[#E3F4F2] px-3 text-xs font-semibold text-[#168B8B] hover:bg-[#d2ece9]"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Run Intelligent Diagnostics</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenAutomation(device.id);
              onClose();
            }}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#17324F] hover:bg-[#F4F7FA]"
          >
            <Wrench className="h-4 w-4 text-[#123B68]" aria-hidden="true" />
            <span>Dispatch Automation Module</span>
          </button>
        </div>

        {/* Recent Device Execution History */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wide text-[#718096]">
            Recent Endpoint Execution History
          </h4>
          {deviceTasks.length === 0 ? (
            <p className="mt-2 text-xs text-[#718096]">
              No tasks dispatched to this endpoint yet.
            </p>
          ) : (
            <div className="mt-2 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
              {deviceTasks.slice(0, 5).map((task) => (
                <div key={task.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#17324F]">{task.moduleName}</div>
                    <div className="font-mono text-[11px] text-[#718096]">
                      {task.id} · {formatUtcDateTime(task.createdAt)}
                    </div>
                  </div>
                  <StatusBadge label={task.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
