'use client';

import { useCallback, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import type { AiReasoningLogEntry } from '@/lib/mts/ai/logger';
import type { ProviderHealthStatus } from '@/lib/mts/ai/providers';
import type {
  AiRuntimeSettings,
  AuditLogEntry,
  AutomationModule,
  AutomationTask,
  CustomerNotification,
  DeviceGroup,
  DiagnosticSession,
  EnrolledDevice,
  EscalationRecord,
  Facility,
  OperatorRole,
  Organization,
  PackageArtifact,
  PrinterProfile,
  SupportInvestigation,
  SupportIssueCategory,
  TargetScope,
  VerificationRecord,
  ZendeskSyncQueueItem,
  ZendeskTicketRecord,
} from '@/lib/mts/types';
import { EnrollmentPanel, type MaskedTokenRecord } from './EnrollmentPanel';
import { DeviceDetailPanel } from './ui/DomainCards';
import { MainLayout } from './ui/MainLayout';
import type { NavSectionId } from './ui/navTypes';
import {
  AiConfigView,
  AuditLogsView,
  GovernanceView,
  NotificationsCenterView,
} from './views/AdminViews';
import { AutomationAndTasksView } from './views/AutomationAndTasksView';
import { DashboardView } from './views/DashboardView';
import { DevicesView } from './views/DevicesView';
import { DiagnosticsView } from './views/DiagnosticsView';
import { IncidentsView } from './views/IncidentsView';
import { IntelligentSupportView } from './views/IntelligentSupportView';
import { PrintersView } from './views/PrintersView';
import { RepositoryView } from './views/RepositoryView';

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
  initialPrinters: PrinterProfile[];
  initialPackages: PackageArtifact[];
  initialAiSettings: AiRuntimeSettings;
  initialInvestigations: SupportInvestigation[];
  initialDiagnosticSessions: DiagnosticSession[];
  initialVerificationRecords: VerificationRecord[];
  initialEscalations: EscalationRecord[];
  initialCustomerNotifications: CustomerNotification[];
  initialZendeskSyncQueue: ZendeskSyncQueueItem[];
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
  initialPrinters,
  initialPackages,
  initialAiSettings,
  initialInvestigations,
  initialDiagnosticSessions,
  initialVerificationRecords,
  initialEscalations,
  initialCustomerNotifications,
  initialZendeskSyncQueue,
}: CentralCommandAppProps) {
  const [activeSection, setActiveSection] = useState<NavSectionId>('dashboard');
  const [organizationId, setOrganizationId] = useState<string>(
    initialOrganizations[0]?.id ?? 'org-northstar'
  );
  const [actorRole, setActorRole] = useState<OperatorRole>('admin');
  const [globalSearch, setGlobalSearch] = useState('');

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
  const [printers, setPrinters] = useState<PrinterProfile[]>(initialPrinters);
  const [packages, setPackages] = useState<PackageArtifact[]>(initialPackages);
  const [aiSettings, setAiSettings] = useState<AiRuntimeSettings>(initialAiSettings);
  const [investigations, setInvestigations] =
    useState<SupportInvestigation[]>(initialInvestigations);
  const [diagnosticSessions, setDiagnosticSessions] =
    useState<DiagnosticSession[]>(initialDiagnosticSessions);
  const [verificationRecords, setVerificationRecords] =
    useState<VerificationRecord[]>(initialVerificationRecords);
  const [escalations, setEscalations] = useState<EscalationRecord[]>(initialEscalations);
  const [customerNotifications, setCustomerNotifications] = useState<CustomerNotification[]>(
    initialCustomerNotifications
  );
  const [zendeskSyncQueue, setZendeskSyncQueue] =
    useState<ZendeskSyncQueueItem[]>(initialZendeskSyncQueue);
  const [selectedInvestigationId, setSelectedInvestigationId] = useState<string | null>(
    initialInvestigations[0]?.id ?? null
  );

  const [inspectedDevice, setInspectedDevice] = useState<EnrolledDevice | null>(null);
  const [diagnoseDeviceId, setDiagnoseDeviceId] = useState<string | null>(null);
  const [dispatchDeviceId, setDispatchDeviceId] = useState<string | null>(null);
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

  const showNotice = (type: 'success' | 'error', text: string) => {
    setBannerNotice({ type, text });
  };

  const refreshOrganizationData = useCallback(async (orgId: string) => {
    setIsLoading(true);
    try {
      const [
        devicesRes,
        tasksRes,
        auditRes,
        tokensRes,
        zendeskRes,
        printersRes,
        packagesRes,
        supportRes,
      ] = await Promise.all([
        fetch(`/api/v1/devices?organizationId=${encodeURIComponent(orgId)}`),
        fetch(`/api/v1/tasks?organizationId=${encodeURIComponent(orgId)}`),
        fetch(`/api/v1/audit?organizationId=${encodeURIComponent(orgId)}`),
        fetch(`/api/v1/enrollment-tokens?organizationId=${encodeURIComponent(orgId)}`),
        fetch(`/api/v1/zendesk?organizationId=${encodeURIComponent(orgId)}`),
        fetch(`/api/v1/printers?organizationId=${encodeURIComponent(orgId)}`),
        fetch('/api/v1/packages'),
        fetch(`/api/v1/support/investigations?organizationId=${encodeURIComponent(orgId)}`),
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
      if (printersRes.ok) {
        const pr = await printersRes.json();
        setPrinters(pr.printers ?? []);
      }
      if (packagesRes.ok) {
        const pk = await packagesRes.json();
        setPackages(pk.packages ?? []);
      }
      if (supportRes.ok) {
        const sp = await supportRes.json();
        setInvestigations(sp.investigations ?? []);
        setDiagnosticSessions(sp.diagnosticSessions ?? []);
        setVerificationRecords(sp.verificationRecords ?? []);
        setEscalations(sp.escalations ?? []);
        setCustomerNotifications(sp.customerNotifications ?? []);
        setZendeskSyncQueue(sp.zendeskSyncQueue ?? []);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleOrganizationChange = (nextOrgId: string) => {
    setOrganizationId(nextOrgId);
    setInspectedDevice(null);
    void refreshOrganizationData(nextOrgId);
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
      parameters: { triggeredFrom: 'device-detail-panel' },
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

  const handleToggleModuleApproved = async (moduleId: string, isApproved: boolean) => {
    const res = await fetch('/api/v1/modules', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationId,
        moduleId,
        isApproved,
        actor: actorIdentity,
        actorRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Unable to update module approval state.');
      return;
    }
    showNotice(
      'success',
      `Module ${data.module.name} ${data.module.isApproved ? 'approved' : 'disabled'}.`
    );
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

  const handleCreateGroup = async (payload: {
    facilityId: string;
    name: string;
    description: string;
    deviceIds: string[];
  }) => {
    const res = await fetch('/api/v1/groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationId,
        ...payload,
        actor: actorIdentity,
        actorRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Unable to create device group.');
      return false;
    }
    showNotice('success', `Created device group "${data.group.name}".`);
    await refreshOrganizationData(organizationId);
    return true;
  };

  const handleCreatePrinter = async (payload: {
    facilityId: string;
    name: string;
    model: string;
    driverName: string;
    driverVersion: string;
    portAddress: string;
    supportedOs: string;
  }) => {
    const res = await fetch('/api/v1/printers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationId,
        ...payload,
        actor: actorIdentity,
        actorRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Unable to register printer profile.');
      return false;
    }
    showNotice('success', `Registered printer profile ${data.printer.name}.`);
    await refreshOrganizationData(organizationId);
    return true;
  };

  const handleRegisterPackage = async (payload: {
    name: string;
    category: 'software' | 'driver' | 'configuration';
    version: string;
    publisher: string;
    sha256: string;
    compatibility: string;
    sizeMb: number;
    signatureStatus: 'signed_trusted' | 'unsigned' | 'expired';
  }) => {
    const res = await fetch('/api/v1/packages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationId,
        ...payload,
        actor: actorIdentity,
        actorRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Unable to register artifact.');
      return false;
    }
    showNotice('success', `Registered ${data.package.name} v${data.package.version} for review.`);
    await refreshOrganizationData(organizationId);
    return true;
  };

  const handleUpdatePackageStatus = async (
    packageId: string,
    approvalStatus: 'approved' | 'pending_review' | 'deprecated'
  ) => {
    const res = await fetch('/api/v1/packages', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationId,
        packageId,
        approvalStatus,
        actor: actorIdentity,
        actorRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Unable to update package approval status.');
      return;
    }
    showNotice('success', `Package ${data.package.name} marked ${data.package.approvalStatus}.`);
    await refreshOrganizationData(organizationId);
  };

  const handleSaveAiSettings = async (
    next: Omit<AiRuntimeSettings, 'lastSuccessfulInferenceAt'>
  ) => {
    const res = await fetch('/api/v1/ai-config', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationId,
        ...next,
        actor: actorIdentity,
        actorRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Unable to save AI runtime configuration.');
      return;
    }
    setAiSettings(data.aiSettings);
    showNotice(
      'success',
      `Saved AI provider routing (${data.aiSettings.preferredProvider} / ${data.aiSettings.selectedModel}).`
    );
    await refreshOrganizationData(organizationId);
  };

  const handleSubmitCustomerIntake = async (payload: {
    facilityId: string | null;
    customerId: string;
    customerName: string;
    customerEmail: string;
    subject: string;
    description: string;
    reportedCategory: SupportIssueCategory;
    selectedDeviceId: string | null;
    hostnameHint: string | null;
    simulateAiUnavailable: boolean;
    simulateZendeskUnavailable: boolean;
  }): Promise<string | null> => {
    const res = await fetch('/api/v1/support/intake', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationId,
        ...payload,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Support request intake failed.');
      return null;
    }
    showNotice(
      'success',
      `Created ${data.investigation.zendeskTicketId} (${data.investigation.investigationStatus.replaceAll('_', ' ')}).`
    );
    await refreshOrganizationData(organizationId);
    return data.investigation.id as string;
  };

  const handleAdvanceInvestigation = async (
    investigationId: string,
    action:
      | 'approve_and_verify'
      | 'simulate_remediation_fail'
      | 'reject_and_escalate'
      | 'retry_zendesk_sync',
    note?: string
  ) => {
    const res = await fetch(
      `/api/v1/support/investigations/${encodeURIComponent(investigationId)}/advance`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          actor: actorIdentity,
          actorRole,
          note,
        }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      showNotice('error', data.error || 'Unable to advance investigation.');
      return;
    }
    showNotice(
      'success',
      `Investigation ${data.investigation.zendeskTicketId} updated (${data.investigation.investigationStatus.replaceAll('_', ' ')}).`
    );
    await refreshOrganizationData(organizationId);
  };

  const pendingTasks = useMemo(
    () => tasks.filter((t) => t.status === 'pending_approval'),
    [tasks]
  );
  const attentionDevices = useMemo(
    () =>
      devices.filter(
        (d) => d.connectionStatus === 'offline' || d.connectionStatus === 'degraded'
      ),
    [devices]
  );
  const escalatedTickets = useMemo(
    () =>
      zendeskTickets.filter(
        (z) => z.status === 'escalated' || z.status === 'pending_human' || z.status === 'open'
      ),
    [zendeskTickets]
  );
  const offlineCount = useMemo(
    () => devices.filter((d) => d.connectionStatus === 'offline').length,
    [devices]
  );

  const sidebarCounts = {
    approvals: pendingTasks.length,
    notifications:
      pendingTasks.length + attentionDevices.length + escalatedTickets.length,
    incidents: escalatedTickets.length,
    offline: offlineCount,
    support: investigations.filter((i) => i.investigationStatus !== 'resolved').length,
    supportApprovals: investigations.filter(
      (i) => i.investigationStatus === 'awaiting_approval'
    ).length,
    supportEscalations: investigations.filter(
      (i) => i.investigationStatus === 'escalated'
    ).length,
  };

  const activeOrgName =
    organizations.find((o) => o.id === organizationId)?.name ?? 'MTS Workspace';

  return (
    <MainLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      counts={sidebarCounts}
      organizations={organizations}
      organizationId={organizationId}
      onOrganizationChange={handleOrganizationChange}
      actorRole={actorRole}
      onActorRoleChange={setActorRole}
      actorIdentity={actorIdentity}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      pendingTasks={pendingTasks}
      attentionDevices={attentionDevices}
      escalatedTickets={escalatedTickets}
      bannerNotice={bannerNotice}
      onDismissBanner={() => setBannerNotice(null)}
    >
      <motion.div
        key={activeSection}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
      >
        {activeSection === 'dashboard' && (
          <DashboardView
            organizationName={activeOrgName}
            devices={devices}
            facilities={facilities}
            tasks={tasks}
            tickets={zendeskTickets}
            actorRole={actorRole}
            onNavigate={setActiveSection}
            onInspectDevice={setInspectedDevice}
            onTaskDecision={handleTaskDecision}
          />
        )}

        {(activeSection === 'support-overview' ||
          activeSection === 'support-queue' ||
          activeSection === 'support-details' ||
          activeSection === 'support-diagnostics' ||
          activeSection === 'support-ai' ||
          activeSection === 'support-approvals' ||
          activeSection === 'support-monitor' ||
          activeSection === 'support-escalations' ||
          activeSection === 'support-history') && (
          <IntelligentSupportView
            mode={activeSection}
            organization={organizations.find((o) => o.id === organizationId)}
            facilities={facilities}
            devices={devices}
            tasks={tasks}
            zendeskTickets={zendeskTickets}
            investigations={investigations}
            diagnosticSessions={diagnosticSessions}
            verificationRecords={verificationRecords}
            escalations={escalations}
            customerNotifications={customerNotifications}
            zendeskSyncQueue={zendeskSyncQueue}
            actorRole={actorRole}
            globalSearch={globalSearch}
            selectedInvestigationId={selectedInvestigationId}
            onSelectInvestigation={setSelectedInvestigationId}
            onNavigate={setActiveSection}
            onSubmitCustomerIntake={handleSubmitCustomerIntake}
            onAdvanceInvestigation={handleAdvanceInvestigation}
          />
        )}

        {activeSection === 'mts-agent' && (
          <EnrollmentPanel
            organizationId={organizationId}
            facilities={facilities}
            tokens={tokens}
            actorRole={actorRole}
            onIssueToken={handleIssueToken}
            onEnrollEndpoint={handleEnrollEndpoint}
          />
        )}

        {(activeSection === 'devices' ||
          activeSection === 'device-groups' ||
          activeSection === 'organizations' ||
          activeSection === 'facilities' ||
          activeSection === 'device-inventory') && (
          <DevicesView
            mode={activeSection}
            organizations={organizations}
            organizationId={organizationId}
            onSelectOrganization={handleOrganizationChange}
            facilities={facilities}
            groups={groups}
            devices={devices}
            actorRole={actorRole}
            globalSearch={globalSearch}
            isLoading={isLoading}
            onRefresh={() => refreshOrganizationData(organizationId)}
            onInspectDevice={setInspectedDevice}
            onRunDiagnostics={(id) => {
              setDiagnoseDeviceId(id);
              setActiveSection('diagnostics');
            }}
            onOpenEnrollment={() => setActiveSection('mts-agent')}
            onCreateGroup={handleCreateGroup}
          />
        )}

        {(activeSection === 'automation' ||
          activeSection === 'automation-library' ||
          activeSection === 'tasks' ||
          activeSection === 'approvals' ||
          activeSection === 'execution-history' ||
          activeSection === 'policies') && (
          <AutomationAndTasksView
            mode={activeSection}
            devices={devices}
            groups={groups}
            facilities={facilities}
            modules={modules}
            tasks={tasks}
            actorRole={actorRole}
            globalSearch={globalSearch}
            preselectedDeviceId={dispatchDeviceId}
            onDispatchTask={handleDispatchTask}
            onTaskDecision={handleTaskDecision}
            onToggleModuleApproved={handleToggleModuleApproved}
          />
        )}

        {activeSection === 'diagnostics' && (
          <DiagnosticsView
            organizationId={organizationId}
            devices={devices}
            tasks={tasks}
            initialDeviceId={diagnoseDeviceId}
            initialProviders={initialProviders}
            initialReasoningLogs={initialReasoningLogs}
            actorRole={actorRole}
            onQueueAiProposal={handleDispatchTask}
          />
        )}

        {activeSection === 'printers' && (
          <PrintersView
            organizationId={organizationId}
            printers={printers}
            facilities={facilities}
            devices={devices}
            tasks={tasks}
            actorRole={actorRole}
            onCreatePrinter={handleCreatePrinter}
            onDispatchPrinterTask={handleDispatchTask}
          />
        )}

        {(activeSection === 'software' || activeSection === 'drivers') && (
          <RepositoryView
            mode={activeSection}
            packages={packages}
            actorRole={actorRole}
            globalSearch={globalSearch}
            onRegisterPackage={handleRegisterPackage}
            onUpdatePackageStatus={handleUpdatePackageStatus}
          />
        )}

        {(activeSection === 'incidents' ||
          activeSection === 'zendesk' ||
          activeSection === 'connectwise') && (
          <IncidentsView
            mode={activeSection}
            tickets={zendeskTickets}
            devices={devices}
            globalSearch={globalSearch}
          />
        )}

        {activeSection === 'ai-config' && (
          <AiConfigView
            aiSettings={aiSettings}
            providers={initialProviders}
            actorRole={actorRole}
            onSaveAiSettings={handleSaveAiSettings}
          />
        )}

        {activeSection === 'audit-logs' && (
          <AuditLogsView auditLogs={auditLogs} globalSearch={globalSearch} />
        )}

        {activeSection === 'notifications' && (
          <NotificationsCenterView
            pendingTasks={pendingTasks}
            attentionDevices={attentionDevices}
            escalatedTickets={escalatedTickets}
            onNavigate={setActiveSection}
          />
        )}

        {(activeSection === 'administrators' ||
          activeSection === 'roles' ||
          activeSection === 'system-settings') && (
          <GovernanceView
            mode={activeSection}
            actorRole={actorRole}
            onActorRoleChange={setActorRole}
          />
        )}
      </motion.div>

      <DeviceDetailPanel
        device={inspectedDevice}
        facility={facilities.find((f) => f.id === inspectedDevice?.facilityId)}
        deviceTasks={
          inspectedDevice
            ? tasks.filter((t) => t.targetDeviceIds.includes(inspectedDevice.id))
            : []
        }
        actorRole={actorRole}
        onClose={() => setInspectedDevice(null)}
        onHeartbeat={handleSendHeartbeat}
        onQuickInventory={handleQuickInventory}
        onRunDiagnostics={(id) => {
          setDiagnoseDeviceId(id);
          setActiveSection('diagnostics');
        }}
        onOpenAutomation={(id) => {
          setDispatchDeviceId(id);
          setActiveSection('automation');
        }}
      />
    </MainLayout>
  );
}
