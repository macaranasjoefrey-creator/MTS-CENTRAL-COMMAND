'use client';

import { useCallback, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import type { AiReasoningLogEntry } from '@/lib/mts/ai/logger';
import type { ProviderHealthStatus } from '@/lib/mts/ai/providers';
import type {
  AuditLogEntry,
  AutomationModule,
  AutomationTask,
  DeviceGroup,
  EnrolledDevice,
  Facility,
  OperatorRole,
  Organization,
  TargetScope,
  ZendeskTicketRecord,
} from '@/lib/mts/types';
import { AuditPanel } from './AuditPanel';
import { AutomationPanel } from './AutomationPanel';
import { DiagnosticsPanel } from './DiagnosticsPanel';
import { EnrollmentPanel, type MaskedTokenRecord } from './EnrollmentPanel';
import { FleetPanel } from './FleetPanel';

type ActiveSection = 'endpoints' | 'automation' | 'diagnostics' | 'enrollment' | 'audit';

interface CentralCommandAppProps {
  initialOrganizations: Organization[];
  initialFacilities: Facility[];
  initialGroups: DeviceGroup[];
  initialDevices: EnrolledDevice[];
  initialModules: AutomationModule[];
  initialTasks: AutomationTask[];
  initialAuditLogs: AuditLogEntry[];
  initialTokens: MaskedTokenRecord[];
  initialProviders: ProviderHealthStatus[];
  initialReasoningLogs: AiReasoningLogEntry[];
  initialZendeskTickets: ZendeskTicketRecord[];
}

export function CentralCommandApp({
  initialOrganizations,
  initialFacilities,
  initialGroups,
  initialDevices,
  initialModules,
  initialTasks,
  initialAuditLogs,
  initialTokens,
  initialProviders,
  initialReasoningLogs,
  initialZendeskTickets,
}: CentralCommandAppProps) {
  const [activeSection, setActiveSection] = useState<ActiveSection>('endpoints');
  const [organizationId, setOrganizationId] = useState<string>(
    initialOrganizations[0]?.id ?? 'org-northstar'
  );
  const [actorRole, setActorRole] = useState<OperatorRole>('admin');
  const [organizations] = useState<Organization[]>(initialOrganizations);
  const [facilities, setFacilities] = useState<Facility[]>(initialFacilities);
  const [groups, setGroups] = useState<DeviceGroup[]>(initialGroups);
  const [devices, setDevices] = useState<EnrolledDevice[]>(initialDevices);
  const [modules, setModules] = useState<AutomationModule[]>(initialModules);
  const [tasks, setTasks] = useState<AutomationTask[]>(initialTasks);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(initialAuditLogs);
  const [tokens, setTokens] = useState<MaskedTokenRecord[]>(initialTokens);
  const [zendeskTickets, setZendeskTickets] =
    useState<ZendeskTicketRecord[]>(initialZendeskTickets);
  const [diagnoseDeviceId, setDiagnoseDeviceId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const actorIdentity =
    actorRole === 'admin'
      ? 'j.macaranas@mts.local'
      : actorRole === 'technician'
        ? 'l.chen@mts.local'
        : 'auditor.readonly@mts.local';

  const refreshOrganizationData = useCallback(async (orgId: string) => {
    setIsLoading(true);
    try {
      const [devicesRes, tasksRes, auditRes, tokensRes, zendeskRes] = await Promise.all([
        fetch(`/api/v1/devices?organizationId=${encodeURIComponent(orgId)}`),
        fetch(`/api/v1/tasks?organizationId=${encodeURIComponent(orgId)}`),
        fetch(`/api/v1/audit?organizationId=${encodeURIComponent(orgId)}`),
        fetch(`/api/v1/enrollment-tokens?organizationId=${encodeURIComponent(orgId)}`),
        fetch(`/api/v1/zendesk?organizationId=${encodeURIComponent(orgId)}`),
      ]);

      if (devicesRes.ok) {
        const d = await devicesRes.json();
        setFacilities(d.facilities ?? []);
        setGroups(d.groups ?? []);
        setDevices(d.devices ?? []);
        setModules(d.modules ?? []);
      }
      if (tasksRes.ok) {
        const t = await tasksRes.json();
        setTasks(t.tasks ?? []);
      }
      if (auditRes.ok) {
        const a = await auditRes.json();
        setAuditLogs(a.auditLogs ?? []);
      }
      if (tokensRes.ok) {
        const tok = await tokensRes.json();
        setTokens(tok.tokens ?? []);
      }
      if (zendeskRes.ok) {
        const zd = await zendeskRes.json();
        setZendeskTickets(zd.tickets ?? []);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleOrganizationChange = (nextOrgId: string) => {
    setOrganizationId(nextOrgId);
    void refreshOrganizationData(nextOrgId);
  };

  const showNotice = (type: 'success' | 'error', text: string) => {
    setBannerNotice({ type, text });
  };

  const handleSendHeartbeat = async (deviceId: string) => {
    const res = await fetch(`/api/v1/devices/${encodeURIComponent(deviceId)}/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionStatus: 'online' }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Heartbeat update failed.');
      return;
    }
    showNotice('success', `Heartbeat acknowledged from ${data.device.hostname}.`);
    await refreshOrganizationData(organizationId);
  };

  const handleDispatchTask = async (payload: {
    moduleId: string;
    targetScope: TargetScope;
    targetId: string;
    parameters: Record<string, string>;
    origin?: 'operator' | 'ai_proposal';
  }) => {
    const res = await fetch('/api/v1/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationId,
        moduleId: payload.moduleId,
        targetScope: payload.targetScope,
        targetId: payload.targetId,
        requestedBy: actorIdentity,
        actorRole,
        origin: payload.origin ?? 'operator',
        parameters: payload.parameters,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Task blocked by execution policy.');
      await refreshOrganizationData(organizationId);
      return;
    }
    showNotice(
      'success',
      `Task ${data.task.id} (${data.task.status.replace('_', ' ')}) — ${data.policy.reason}`
    );
    await refreshOrganizationData(organizationId);
  };

  const handleQuickInventory = async (deviceId: string) => {
    await handleDispatchTask({
      moduleId: 'mod.inventory.collect',
      targetScope: 'device',
      targetId: deviceId,
      parameters: { triggeredFrom: 'fleet-inspector' },
    });
  };

  const handleTaskDecision = async (
    taskId: string,
    decision: 'approve' | 'reject' | 'cancel' | 'complete' | 'fail'
  ) => {
    const res = await fetch(`/api/v1/tasks/${encodeURIComponent(taskId)}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        decision,
        actor: actorIdentity,
        actorRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Task state transition rejected.');
      return;
    }
    const zdNote = data.zendeskTicket
      ? ` · Synced ${data.zendeskTicket.externalTicketId} (${data.zendeskTicket.status})`
      : '';
    showNotice('success', `Task ${data.task.id} updated to ${data.task.status}${zdNote}.`);
    await refreshOrganizationData(organizationId);
  };

  const handleIssueToken = async (facilityId: string, ttlMinutes: number) => {
    const res = await fetch('/api/v1/enrollment-tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationId,
        facilityId,
        ttlMinutes,
        issuedBy: actorIdentity,
        actorRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Unable to issue enrollment token.');
      return null;
    }
    showNotice('success', 'Single-use enrollment token issued.');
    await refreshOrganizationData(organizationId);
    return data.token as string;
  };

  const handleEnrollEndpoint = async (payload: {
    enrollmentToken: string;
    hostname: string;
    hardwareFingerprint: string;
    osVersion: string;
    agentVersion: string;
  }) => {
    const res = await fetch('/api/v1/enroll', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Endpoint registration failed.');
      return;
    }
    showNotice('success', `Endpoint ${data.device.hostname} enrolled and credential issued.`);
    await refreshOrganizationData(organizationId);
  };

  const onlineCount = useMemo(
    () => devices.filter((d) => d.connectionStatus === 'online').length,
    [devices]
  );
  const pendingApprovalCount = useMemo(
    () => tasks.filter((t) => t.status === 'pending_approval').length,
    [tasks]
  );

  const navItems: { id: ActiveSection; label: string }[] = [
    { id: 'endpoints', label: 'Endpoints' },
    { id: 'automation', label: 'Automation' },
    { id: 'diagnostics', label: 'Diagnostics' },
    { id: 'enrollment', label: 'Enrollment' },
    { id: 'audit', label: 'Audit Log' },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-4 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveSection('endpoints')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MTS Central Command
          </button>

          <nav
            aria-label="Primary sections"
            className="hidden items-center gap-6 md:flex"
          >
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition-colors ${
                    active
                      ? 'border-blue-600 text-slate-900'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('enrollment')}
              className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800"
            >
              Issue Token
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab navigation (respects <= 15% mobile height) */}
      <nav
        aria-label="Mobile sections"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white px-2 py-1.5 md:hidden"
      >
        {navItems.map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`min-h-[44px] px-2 text-xs font-medium ${
                active ? 'text-blue-600 underline underline-offset-4' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      <main className="mx-auto max-w-[1320px] space-y-6 px-4 pb-24 pt-6 sm:px-6 md:pb-12">
        {/* Workspace Toolbar: Org Tenant Scope & RBAC Context */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 text-balance sm:text-3xl">
              Endpoint Automation & Security Control Plane
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Organization-isolated fleet management, Risk Level 1–4 policy enforcement, and AI-assisted diagnostic remediation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="space-y-1">
              <label htmlFor="org-switcher" className="block text-xs font-medium text-slate-500">
                Organization Scope
              </label>
              <select
                id="org-switcher"
                value={organizationId}
                onChange={(e) => handleOrganizationChange(e.target.value)}
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <span className="block text-xs font-medium text-slate-500">
                Operator RBAC Role
              </span>
              <div
                role="group"
                aria-label="Operator RBAC role"
                className="flex h-10 items-center gap-1 rounded-lg bg-slate-100 p-1"
              >
                {(['admin', 'technician', 'viewer'] as const).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setActorRole(role)}
                    className={`h-8 whitespace-nowrap rounded-md px-2.5 text-xs font-medium capitalize transition-colors ${
                      actorRole === role
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 4-column KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Enrolled Endpoints</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {devices.length}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Across {facilities.length} facilities
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Online Endpoints</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
              {onlineCount}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {devices.length - onlineCount} degraded or offline
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Pending Approvals</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700">
              {pendingApprovalCount}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Level 3/4 or AI-gated tasks
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Audit Records</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {auditLogs.length}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Sprint 1 local repository mode
            </div>
          </div>
        </div>

        {bannerNotice && (
          <div
            role="status"
            className={`flex items-center justify-between gap-4 rounded-lg border px-4 py-3 text-sm ${
              bannerNotice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            <span>{bannerNotice.text}</span>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="shrink-0 text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <motion.div
          key={activeSection}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeSection === 'endpoints' && (
            <FleetPanel
              devices={devices}
              facilities={facilities}
              modules={modules}
              actorRole={actorRole}
              isLoading={isLoading}
              onRefresh={() => refreshOrganizationData(organizationId)}
              onSendHeartbeat={handleSendHeartbeat}
              onQuickInventory={handleQuickInventory}
              onOpenDiagnose={(id) => {
                setDiagnoseDeviceId(id);
                setActiveSection('diagnostics');
              }}
            />
          )}

          {activeSection === 'automation' && (
            <AutomationPanel
              organizationId={organizationId}
              devices={devices}
              groups={groups}
              facilities={facilities}
              modules={modules}
              tasks={tasks}
              actorRole={actorRole}
              onDispatchTask={handleDispatchTask}
              onTaskDecision={handleTaskDecision}
            />
          )}

          {activeSection === 'diagnostics' && (
            <DiagnosticsPanel
              organizationId={organizationId}
              devices={devices}
              initialDeviceId={diagnoseDeviceId}
              initialProviders={initialProviders}
              initialReasoningLogs={initialReasoningLogs}
              actorRole={actorRole}
              onQueueAiProposal={handleDispatchTask}
            />
          )}

          {activeSection === 'enrollment' && (
            <EnrollmentPanel
              organizationId={organizationId}
              facilities={facilities}
              tokens={tokens}
              actorRole={actorRole}
              onIssueToken={handleIssueToken}
              onEnrollEndpoint={handleEnrollEndpoint}
            />
          )}

          {activeSection === 'audit' && (
            <AuditPanel auditLogs={auditLogs} zendeskTickets={zendeskTickets} />
          )}
        </motion.div>
      </main>
    </div>
  );
}
