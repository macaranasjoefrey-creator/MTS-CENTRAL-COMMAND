'use client';

import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  Monitor,
  MonitorOff,
  Play,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import type {
  AutomationTask,
  EnrolledDevice,
  Facility,
  OperatorRole,
  ZendeskTicketRecord,
} from '@/lib/mts/types';
import { formatUtcDateTime, formatUtcTime } from '@/lib/utils';
import { MetricCard } from '../ui/MetricCard';
import { PageHeader } from '../ui/PageHeader';
import { StatusBadge } from '../ui/StatusBadge';
import type { NavSectionId } from '../ui/navTypes';

interface DashboardViewProps {
  organizationName: string;
  devices: EnrolledDevice[];
  facilities: Facility[];
  tasks: AutomationTask[];
  tickets: ZendeskTicketRecord[];
  actorRole: OperatorRole;
  onNavigate: (section: NavSectionId) => void;
  onInspectDevice: (device: EnrolledDevice) => void;
  onTaskDecision: (
    taskId: string,
    decision: 'approve' | 'reject' | 'cancel' | 'complete' | 'fail'
  ) => Promise<void>;
}

export function DashboardView({
  organizationName,
  devices,
  facilities,
  tasks,
  tickets,
  actorRole,
  onNavigate,
  onInspectDevice,
  onTaskDecision,
}: DashboardViewProps) {
  const onlineDevices = devices.filter((d) => d.connectionStatus === 'online');
  const degradedDevices = devices.filter((d) => d.connectionStatus === 'degraded');
  const offlineDevices = devices.filter((d) => d.connectionStatus === 'offline');
  const maintenanceDevices = devices.filter((d) => d.connectionStatus === 'maintenance');

  const activeAutomations = tasks.filter(
    (t) => t.status === 'queued' || t.status === 'running'
  );
  const pendingApprovals = tasks.filter((t) => t.status === 'pending_approval');
  const attentionDevices = devices.filter(
    (d) =>
      d.connectionStatus === 'offline' ||
      d.connectionStatus === 'degraded' ||
      d.pendingUpdates > 2
  );

  const facilityMap = new Map(facilities.map((f) => [f.id, f]));
  const totalDevices = Math.max(devices.length, 1);

  const healthBreakdown = [
    {
      label: 'Online & Compliant',
      count: onlineDevices.length,
      pct: Math.round((onlineDevices.length / totalDevices) * 100),
      barColor: 'bg-[#168653]',
      textColor: 'text-[#168653]',
    },
    {
      label: 'Degraded / Attention',
      count: degradedDevices.length,
      pct: Math.round((degradedDevices.length / totalDevices) * 100),
      barColor: 'bg-[#C18A16]',
      textColor: 'text-[#C18A16]',
    },
    {
      label: 'Offline / Unreachable',
      count: offlineDevices.length,
      pct: Math.round((offlineDevices.length / totalDevices) * 100),
      barColor: 'bg-[#C63D46]',
      textColor: 'text-[#C63D46]',
    },
    {
      label: 'Maintenance Window',
      count: maintenanceDevices.length,
      pct: Math.round((maintenanceDevices.length / totalDevices) * 100),
      barColor: 'bg-[#168B8B]',
      textColor: 'text-[#168B8B]',
    },
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        sectionLabel={organizationName}
        title="MTS Central Command Overview"
        description="Real-time endpoint posture, Risk Level 1–4 policy gate approvals, intelligent diagnostic proposals, and correlated Zendesk verification outcomes."
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate('mts-agent')}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#17324F] hover:bg-[#F8FAFC]"
            >
              <ShieldCheck className="h-4 w-4 text-[#168B8B]" aria-hidden="true" />
              <span>Enroll Endpoint</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('automation')}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#123B68] px-3.5 text-xs font-semibold text-white hover:bg-[#0B315C]"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dispatch Automation</span>
            </button>
          </>
        }
      />

      {/* Top 4 Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={Monitor}
          label="Connected Devices"
          value={onlineDevices.length}
          description={`${devices.length} enrolled across ${facilities.length} facilities`}
          trend={`${Math.round((onlineDevices.length / totalDevices) * 100)}% healthy`}
          accent="success"
        />
        <MetricCard
          icon={MonitorOff}
          label="Offline Devices"
          value={offlineDevices.length}
          description={`${degradedDevices.length} degraded · requires connectivity check`}
          accent={offlineDevices.length > 0 ? 'error' : 'navy'}
        />
        <MetricCard
          icon={Activity}
          label="Active Automations"
          value={activeAutomations.length}
          description={`${tasks.length} total tasks in organization ledger`}
          accent="teal"
        />
        <MetricCard
          icon={CheckSquare}
          label="Pending Approvals"
          value={pendingApprovals.length}
          description="Level 3/4 or AI-gated tasks awaiting admin"
          accent={pendingApprovals.length > 0 ? 'warning' : 'navy'}
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Device Health Overview */}
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 xl:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-[#17324F]">
                Device Health Overview
              </h2>
              <p className="mt-0.5 text-xs text-[#718096]">
                Fleet connectivity and compliance distribution
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('devices')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#123B68] hover:text-[#168B8B]"
            >
              <span>All devices</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {healthBreakdown.map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#17324F]">{item.label}</span>
                  <span className={`font-mono font-semibold tabular-nums ${item.textColor}`}>
                    {item.count} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F7FA]">
                  <div
                    className={`h-full rounded-full ${item.barColor}`}
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#E2E8F0] pt-4 text-xs">
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <div className="text-[#718096]">Pending OS Updates</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#17324F]">
                {devices.reduce((acc, d) => acc + d.pendingUpdates, 0)}
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <div className="text-[#718096]">Managed Printers</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#17324F]">
                {devices.reduce((acc, d) => acc + d.printersDetected, 0)}
              </div>
            </div>
          </div>
        </div>

        {/* Recent Automation Activity */}
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 xl:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-[#17324F]">
                Recent Automation Activity
              </h2>
              <p className="mt-0.5 text-xs text-[#718096]">
                Latest policy-evaluated tasks across endpoints, groups, and facilities
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#123B68] hover:text-[#168B8B]"
            >
              <span>Task queue</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 divide-y divide-[#E2E8F0]/70">
            {tasks.slice(0, 5).map((task) => (
              <div
                key={task.id}
                className="flex flex-col gap-2.5 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#123B68]">{task.id}</span>
                    <span className="text-[#718096]">·</span>
                    <span className="font-medium text-[#17324F]">{task.moduleName}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#718096]">
                    {task.targetLabel} · {task.requestedBy} ·{' '}
                    <span className="font-mono tabular-nums">{formatUtcTime(task.createdAt, true)}</span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge label={task.status} />
                  {task.status === 'pending_approval' && actorRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => void onTaskDecision(task.id, 'approve')}
                      className="rounded-md bg-[#123B68] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0B315C]"
                    >
                      Approve
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Devices Requiring Attention + Recent Incidents */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 xl:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#C18A16]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#17324F]">
                Devices Requiring Attention
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('devices')}
              className="text-xs font-semibold text-[#123B68] hover:text-[#168B8B]"
            >
              Inspect fleet →
            </button>
          </div>

          {attentionDevices.length === 0 ? (
            <p className="mt-4 text-xs text-[#718096]">
              All enrolled Windows endpoints are online and within update thresholds.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#E2E8F0]/70">
              {attentionDevices.map((dev) => (
                <div
                  key={dev.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#17324F]">{dev.hostname}</span>
                      <StatusBadge label={dev.connectionStatus} />
                    </div>
                    <div className="mt-0.5 truncate text-xs text-[#718096]">
                      {facilityMap.get(dev.facilityId)?.name ?? dev.facilityId} ·{' '}
                      {dev.currentActivity || `${dev.pendingUpdates} pending updates`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectDevice(dev)}
                    className="shrink-0 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#17324F] hover:bg-[#F4F7FA]"
                  >
                    Inspect
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 xl:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Ticket className="h-4 w-4 text-[#123B68]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#17324F]">
                Recent Correlated Incidents
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('incidents')}
              className="text-xs font-semibold text-[#123B68] hover:text-[#168B8B]"
            >
              All incidents →
            </button>
          </div>

          {tickets.length === 0 ? (
            <p className="mt-4 text-xs text-[#718096]">
              No correlated Zendesk incidents for this organization yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#E2E8F0]/70">
              {tickets.slice(0, 4).map((ticket) => (
                <div
                  key={ticket.id}
                  className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#123B68]">
                        {ticket.externalTicketId}
                      </span>
                      <span className="text-[#718096]">·</span>
                      <span className="font-mono text-[11px] text-[#718096]">
                        {formatUtcDateTime(ticket.updatedAt)}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-xs font-semibold text-[#17324F]">
                      {ticket.subject}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-[#718096]">
                      {ticket.verificationResult}
                    </div>
                  </div>
                  <StatusBadge label={ticket.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
