'use client';

import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  FileSearch,
  ListChecks,
  Mail,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Ticket,
  UserCheck,
  X,
} from 'lucide-react';
import { SUPPORT_ISSUE_CATEGORIES } from '@/lib/mts/support/classifier';
import type {
  AutomationTask,
  CustomerNotification,
  DiagnosticSession,
  EnrolledDevice,
  EscalationRecord,
  Facility,
  OperatorRole,
  Organization,
  SupportInvestigation,
  SupportIssueCategory,
  VerificationRecord,
  ZendeskSyncQueueItem,
  ZendeskTicketRecord,
} from '@/lib/mts/types';
import { formatUtcDateTime } from '@/lib/utils';
import { DataTable, type DataColumn } from '../ui/DataTable';
import { MetricCard } from '../ui/MetricCard';
import { ModalDialog } from '../ui/ModalDialog';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState } from '../ui/States';
import { StatusBadge } from '../ui/StatusBadge';
import type { NavSectionId } from '../ui/navTypes';

export type IntelligentSupportMode =
  | 'support-overview'
  | 'support-queue'
  | 'support-details'
  | 'support-diagnostics'
  | 'support-ai'
  | 'support-approvals'
  | 'support-monitor'
  | 'support-escalations'
  | 'support-history';

interface IntelligentSupportViewProps {
  mode: IntelligentSupportMode;
  organization: Organization | undefined;
  facilities: Facility[];
  devices: EnrolledDevice[];
  tasks: AutomationTask[];
  zendeskTickets: ZendeskTicketRecord[];
  investigations: SupportInvestigation[];
  diagnosticSessions: DiagnosticSession[];
  verificationRecords: VerificationRecord[];
  escalations: EscalationRecord[];
  customerNotifications: CustomerNotification[];
  zendeskSyncQueue: ZendeskSyncQueueItem[];
  actorRole: OperatorRole;
  globalSearch: string;
  selectedInvestigationId: string | null;
  onSelectInvestigation: (id: string) => void;
  onNavigate: (section: NavSectionId) => void;
  onSubmitCustomerIntake: (payload: {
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
  }) => Promise<string | null>;
  onAdvanceInvestigation: (
    investigationId: string,
    action:
      | 'approve_and_verify'
      | 'simulate_remediation_fail'
      | 'reject_and_escalate'
      | 'retry_zendesk_sync',
    note?: string
  ) => Promise<void>;
}

const QUEUE_TABS = [
  { id: 'all', label: 'All investigations' },
  { id: 'active', label: 'Active' },
  { id: 'awaiting_approval', label: 'Awaiting Approval' },
  { id: 'escalated', label: 'Escalated' },
  { id: 'resolved', label: 'Resolved' },
] as const;

export function IntelligentSupportView({
  mode,
  organization,
  facilities,
  devices,
  tasks,
  zendeskTickets,
  investigations,
  diagnosticSessions,
  verificationRecords,
  escalations,
  customerNotifications,
  zendeskSyncQueue,
  actorRole,
  globalSearch,
  selectedInvestigationId,
  onSelectInvestigation,
  onNavigate,
  onSubmitCustomerIntake,
  onAdvanceInvestigation,
}: IntelligentSupportViewProps) {
  const [queueTab, setQueueTab] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [operatorNote, setOperatorNote] = useState('');

  // Test Customer Support Intake Simulator state (exercises the Customer Portal API contract)
  const [customerName, setCustomerName] = useState('Jordan Morales');
  const [customerEmail, setCustomerEmail] = useState('j.morales@northstarhealth.org');
  const [reportedCategory, setReportedCategory] =
    useState<SupportIssueCategory>('Printer Problems');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(devices[0]?.id ?? '');
  const [hostnameHint, setHostnameHint] = useState('');
  const [subject, setSubject] = useState('Nursing station printer fails to output patient labels');
  const [description, setDescription] = useState(
    'Jobs sit in the local Windows spooler queue and need controlled spooler inspection or driver check.'
  );
  const [simulateAiUnavailable, setSimulateAiUnavailable] = useState(false);
  const [simulateZendeskUnavailable, setSimulateZendeskUnavailable] = useState(false);

  const facilityMap = useMemo(() => new Map(facilities.map((f) => [f.id, f])), [facilities]);
  const deviceMap = useMemo(() => new Map(devices.map((d) => [d.id, d])), [devices]);
  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const query = globalSearch.trim().toLowerCase();

  const filteredInvestigations = useMemo(() => {
    return investigations.filter((inv) => {
      if (queueTab === 'active') {
        if (inv.investigationStatus === 'resolved' || inv.investigationStatus === 'escalated') {
          return false;
        }
      } else if (queueTab !== 'all' && inv.investigationStatus !== queueTab) {
        return false;
      }

      if (categoryFilter !== 'all' && inv.classification.category !== categoryFilter) {
        return false;
      }

      if (query) {
        const devName = inv.identifiedDeviceId
          ? deviceMap.get(inv.identifiedDeviceId)?.hostname ?? ''
          : '';
        const hay =
          `${inv.zendeskTicketId} ${inv.customerName} ${inv.customerEmail} ${inv.subject} ${inv.classification.category} ${devName}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [investigations, queueTab, categoryFilter, query, deviceMap]);

  const activeInvestigation = useMemo(
    () =>
      investigations.find((i) => i.id === selectedInvestigationId) ?? investigations[0] ?? null,
    [investigations, selectedInvestigationId]
  );

  // Metrics for Support Overview (8 KPIs from Section 15.1)
  const metrics = useMemo(() => {
    const newTickets = investigations.filter((i) => i.investigationStatus === 'new_ticket').length;
    const activeInv = investigations.filter(
      (i) => i.investigationStatus !== 'resolved' && i.investigationStatus !== 'escalated'
    ).length;
    const aiAssisted = investigations.filter(
      (i) => i.aiProposal !== null || i.aiAnalysisStatus === 'proposal_ready'
    ).length;
    const pendingApprovals = investigations.filter(
      (i) => i.investigationStatus === 'awaiting_approval'
    ).length;
    const activeRemediation = investigations.filter(
      (i) => i.investigationStatus === 'remediating' || i.investigationStatus === 'verifying'
    ).length;
    const failedAutomation = verificationRecords.filter(
      (v) => v.outcome === 'VERIFICATION_FAILED' || v.outcome === 'PARTIALLY_RESOLVED'
    ).length;
    const escalatedCount = investigations.filter(
      (i) => i.investigationStatus === 'escalated'
    ).length;
    const resolvedCount = investigations.filter(
      (i) => i.investigationStatus === 'resolved'
    ).length;
    return {
      newTickets,
      activeInv,
      aiAssisted,
      pendingApprovals,
      activeRemediation,
      failedAutomation,
      escalatedCount,
      resolvedCount,
    };
  }, [investigations, verificationRecords]);

  const openDetails = (id: string) => {
    onSelectInvestigation(id);
    onNavigate('support-details');
  };

  const handleAction = async (
    investigationId: string,
    action:
      | 'approve_and_verify'
      | 'simulate_remediation_fail'
      | 'reject_and_escalate'
      | 'retry_zendesk_sync'
  ) => {
    setActionBusyId(`${investigationId}:${action}`);
    try {
      await onAdvanceInvestigation(investigationId, action, operatorNote.trim() || undefined);
      setOperatorNote('');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSubmitIntake = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const targetDevice = devices.find((d) => d.id === selectedDeviceId);
      const createdId = await onSubmitCustomerIntake({
        facilityId: targetDevice?.facilityId ?? facilities[0]?.id ?? null,
        customerId: `cust-${customerEmail.split('@')[0]}`,
        customerName,
        customerEmail,
        subject,
        description,
        reportedCategory,
        selectedDeviceId: selectedDeviceId || null,
        hostnameHint: hostnameHint.trim() || null,
        simulateAiUnavailable,
        simulateZendeskUnavailable,
      });
      setIntakeOpen(false);
      if (createdId) {
        openDetails(createdId);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const queueColumns: DataColumn<SupportInvestigation>[] = [
    {
      key: 'ticket',
      header: 'Ticket ID',
      render: (inv) => (
        <div>
          <div className="font-mono text-xs font-bold text-[#0B3B66]">{inv.zendeskTicketId}</div>
          <div className="font-mono text-[10px] text-[#718096]">{inv.id}</div>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer & Subject',
      render: (inv) => (
        <div className="min-w-0 max-w-xs">
          <div className="truncate font-semibold text-[#17324F]">{inv.subject}</div>
          <div className="truncate text-xs text-[#718096]">
            {inv.customerName} ({inv.customerEmail})
          </div>
        </div>
      ),
    },
    {
      key: 'orgFacility',
      header: 'Organization / Facility',
      render: (inv) => (
        <div className="text-xs">
          <div className="font-medium text-[#17324F]">{organization?.name ?? inv.organizationId}</div>
          <div className="text-[#718096]">
            {inv.facilityId ? facilityMap.get(inv.facilityId)?.name ?? inv.facilityId : 'Unassigned'}
          </div>
        </div>
      ),
    },
    {
      key: 'device',
      header: 'Device',
      render: (inv) => {
        const dev = inv.identifiedDeviceId ? deviceMap.get(inv.identifiedDeviceId) : null;
        return (
          <div className="text-xs">
            <div className="font-mono font-semibold text-[#17324F]">
              {dev?.hostname ?? 'Unidentified'}
            </div>
            <div className="text-[11px] text-[#718096]">
              {inv.deviceIdentificationStatus.replaceAll('_', ' ')}
            </div>
          </div>
        );
      },
    },
    {
      key: 'category',
      header: 'Issue Category & Priority',
      render: (inv) => (
        <div className="text-xs">
          <div className="font-medium text-[#17324F]">{inv.classification.category}</div>
          <div className="uppercase text-[10px] font-bold tracking-wide text-[#718096]">
            {inv.classification.priority} · {inv.classification.severity}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Investigation / AI',
      render: (inv) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge label={inv.investigationStatus} />
          <StatusBadge label={inv.aiAnalysisStatus} showIcon={false} />
        </div>
      ),
    },
    {
      key: 'tech',
      header: 'Assigned Technician',
      render: (inv) => (
        <span className="text-xs text-[#17324F]">
          {inv.assignedTechnician ?? 'MTS Automation Engine'}
        </span>
      ),
    },
  ];

  const renderIntakeModal = () => (
    <ModalDialog
      open={intakeOpen}
      onClose={() => setIntakeOpen(false)}
      title="Submit Customer Support Request (Intake Test)"
      subtitle="Exercises the Customer Portal intake contract -> Zendesk -> Classification -> Device ID -> Agent Diagnostics -> OpenCode AI -> Policy Engine."
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmitIntake} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold text-[#17324F]">Customer Name</label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#17324F]"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#17324F]">Customer Email</label>
            <input
              type="email"
              required
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#17324F]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold text-[#17324F]">Issue Category</label>
            <select
              value={reportedCategory}
              onChange={(e) => setReportedCategory(e.target.value as SupportIssueCategory)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#17324F]"
            >
              {SUPPORT_ISSUE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#17324F]">
              Affected Enrolled Device (Optional)
            </label>
            <select
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#17324F]"
            >
              <option value="">No device selected (test hostname or manual triage)</option>
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.hostname} ({d.connectionStatus})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block font-semibold text-[#17324F]">
            Hostname Hint (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. SEA-NURSE-01"
            value={hostnameHint}
            onChange={(e) => setHostnameHint(e.target.value)}
            className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#17324F]"
          />
        </div>

        <div>
          <label className="mb-1 block font-semibold text-[#17324F]">Subject</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#17324F]"
          />
        </div>

        <div>
          <label className="mb-1 block font-semibold text-[#17324F]">Description</label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs text-[#17324F]"
          />
        </div>

        <div className="flex flex-wrap gap-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <label className="flex items-center gap-2 font-medium text-[#17324F]">
            <input
              type="checkbox"
              checked={simulateAiUnavailable}
              onChange={(e) => setSimulateAiUnavailable(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1]"
            />
            <span>Simulate AI Unavailable (Deterministic Fallback)</span>
          </label>
          <label className="flex items-center gap-2 font-medium text-[#17324F]">
            <input
              type="checkbox"
              checked={simulateZendeskUnavailable}
              onChange={(e) => setSimulateZendeskUnavailable(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1]"
            />
            <span>Simulate Zendesk Unreachable (Queue Retry)</span>
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setIntakeOpen(false)}
            className="min-h-[38px] rounded-lg border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#17324F] hover:bg-[#F8FAFC]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B3B66] px-4 text-xs font-semibold text-white hover:bg-[#092e50] disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{submitting ? 'Running Pipeline…' : 'Submit & Orchestrate'}</span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );

  /* ============================================================================
   * 1. SUPPORT OVERVIEW
   * ==========================================================================*/
  if (mode === 'support-overview') {
    const queuedSyncCount = zendeskSyncQueue.filter((z) => z.status === 'queued_retry').length;

    return (
      <section className="space-y-6">
        <PageHeader
          sectionLabel="Intelligent Support"
          title="Support Overview"
          description="End-to-end automated support telemetry connecting Customer Portal intake, Zendesk, MTS Agent diagnostics, OpenCode AI, Policy Engine, and Verification."
          actions={
            <button
              type="button"
              onClick={() => setIntakeOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B3B66] px-3.5 text-xs font-semibold text-white hover:bg-[#092f52]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Test Customer Request Intake</span>
            </button>
          }
        />

        {/* 8 Required KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            icon={Ticket}
            label="New Tickets"
            value={metrics.newTickets}
            description="Awaiting initial pipeline routing"
            accent="navy"
          />
          <MetricCard
            icon={ListChecks}
            label="Active Investigations"
            value={metrics.activeInv}
            description="Currently classifying, diagnosing, or gated"
            accent="teal"
          />
          <MetricCard
            icon={Bot}
            label="AI-Assisted Investigations"
            value={metrics.aiAssisted}
            description="Structured OpenCode diagnosis attached"
            accent="navy"
          />
          <MetricCard
            icon={ShieldCheck}
            label="Pending Approvals"
            value={metrics.pendingApprovals}
            description="Level 3/4 remediation awaiting admin sign-off"
            accent="warning"
          />
          <MetricCard
            icon={Activity}
            label="Active Remediation"
            value={metrics.activeRemediation}
            description="Executing or undergoing verification"
            accent="teal"
          />
          <MetricCard
            icon={ShieldAlert}
            label="Failed Automation"
            value={metrics.failedAutomation}
            description="Verification checks did not pass"
            accent="error"
          />
          <MetricCard
            icon={AlertTriangle}
            label="Escalated Incidents"
            value={metrics.escalatedCount}
            description="Handed off to human support engineers"
            accent="error"
          />
          <MetricCard
            icon={CheckCircle2}
            label="Resolved Incidents"
            value={metrics.resolvedCount}
            description="Independently verified & ticket solved"
            accent="success"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Recent Investigations */}
          <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 xl:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-[#17324F]">
                  Recent Support Investigations
                </h2>
                <p className="text-xs text-[#718096]">
                  Click any correlated investigation to inspect diagnostics, AI reasoning, policy gate, and verification checks.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('support-queue')}
                className="text-xs font-semibold text-[#0B3B66] hover:text-[#16797F]"
              >
                Open full queue →
              </button>
            </div>

            <div className="mt-4 divide-y divide-[#E2E8F0]">
              {investigations.slice(0, 6).map((inv) => {
                const dev = inv.identifiedDeviceId ? deviceMap.get(inv.identifiedDeviceId) : null;
                return (
                  <div
                    key={inv.id}
                    onClick={() => openDetails(inv.id)}
                    className="flex cursor-pointer flex-wrap items-center justify-between gap-3 py-3 transition-colors hover:bg-[#F8FAFC]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0B3B66]">
                          {inv.zendeskTicketId}
                        </span>
                        <span className="text-xs font-semibold text-[#17324F]">{inv.subject}</span>
                      </div>
                      <div className="mt-1 text-xs text-[#718096]">
                        {inv.customerName} · {inv.classification.category} ·{' '}
                        <span className="font-mono">{dev?.hostname ?? 'Unidentified Endpoint'}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={inv.investigationStatus} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Zendesk Sync & Customer Notification Health */}
          <div className="space-y-4">
            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#17324F]">
                  Zendesk Sync Ledger
                </h3>
                <StatusBadge
                  label={queuedSyncCount > 0 ? 'queued_retry' : 'synced'}
                />
              </div>
              <p className="mt-1 text-xs text-[#718096]">
                {zendeskSyncQueue.length} sync operations tracked · {queuedSyncCount} queued for retry.
              </p>
              <div className="mt-3 space-y-2">
                {zendeskSyncQueue.slice(0, 4).map((q) => (
                  <div
                    key={q.id}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#17324F]">
                        {q.operation}
                      </span>
                      <StatusBadge label={q.status} showIcon={false} />
                    </div>
                    <p className="mt-1 text-[11px] text-[#718096]">{q.summary}</p>
                    {q.status === 'queued_retry' && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleAction(q.supportRequestId, 'retry_zendesk_sync')
                        }
                        className="mt-2 inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-[#0B3B66] hover:bg-[#EAF3FC]"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>Retry Sync Now</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#17324F]">
                  Customer Notifications
                </h3>
                <Mail className="h-4 w-4 text-[#16797F]" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xs text-[#718096]">
                Idempotent event dispatches ({customerNotifications.length} logged).
              </p>
              <div className="mt-3 space-y-2">
                {customerNotifications.slice(0, 3).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#17324F]">
                        {n.eventType.replaceAll('_', ' ')}
                      </span>
                      <StatusBadge label={n.deliveryStatus} showIcon={false} />
                    </div>
                    <p className="mt-1 text-[11px] text-[#718096]">{n.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {renderIntakeModal()}
      </section>
    );
  }

  /* ============================================================================
   * 2. INVESTIGATION QUEUE
   * ==========================================================================*/
  if (mode === 'support-queue') {
    return (
      <section className="space-y-4">
        <PageHeader
          sectionLabel="Intelligent Support"
          title="Investigation Queue"
          description="Live intake queue correlating Zendesk tickets, classified categories, identified endpoints, AI assessments, and assigned technicians."
          actions={
            <button
              type="button"
              onClick={() => setIntakeOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B3B66] px-3.5 text-xs font-semibold text-white hover:bg-[#092f52]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Test Customer Request Intake</span>
            </button>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {QUEUE_TABS.map((tab) => {
              const active = queueTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQueueTab(tab.id)}
                  className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#16797F] bg-[#16797F] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#17324F] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <select
            aria-label="Filter by issue category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#17324F]"
          >
            <option value="all">All 10 issue categories</option>
            {SUPPORT_ISSUE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {filteredInvestigations.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            title="No matching investigations"
            description="Submit a test customer support request or adjust filters."
          />
        ) : (
          <DataTable
            columns={queueColumns}
            rows={filteredInvestigations}
            rowKey={(i) => i.id}
            onRowClick={(i) => openDetails(i.id)}
          />
        )}

        {renderIntakeModal()}
      </section>
    );
  }

  /* ============================================================================
   * 3. INVESTIGATION DETAILS
   * ==========================================================================*/
  if (mode === 'support-details') {
    if (!activeInvestigation) {
      return (
        <section className="space-y-4">
          <PageHeader
            sectionLabel="Intelligent Support"
            title="Investigation Details"
            description="Select an investigation from the queue or submit a test customer support request."
          />
          <EmptyState
            icon={FileSearch}
            title="No investigation selected"
            description="Choose a support request from the Investigation Queue to review its full workflow."
          />
        </section>
      );
    }

    const inv = activeInvestigation;
    const invDevice = inv.identifiedDeviceId ? deviceMap.get(inv.identifiedDeviceId) : null;
    const invSessions = diagnosticSessions.filter((s) =>
      inv.diagnosticSessionIds.includes(s.id)
    );
    const invVerification = inv.verificationId
      ? verificationRecords.find((v) => v.id === inv.verificationId) ?? null
      : null;
    const invEscalation = inv.escalationId
      ? escalations.find((e) => e.id === inv.escalationId) ?? null
      : null;
    const invTask = inv.linkedTaskId ? taskMap.get(inv.linkedTaskId) ?? null : null;
    const invTicket =
      zendeskTickets.find(
        (z) =>
          z.supportRequestId === inv.id || z.externalTicketId === inv.zendeskTicketId
      ) ?? null;
    const invNotifs = customerNotifications.filter((n) => n.supportRequestId === inv.id);

    return (
      <section className="space-y-6">
        <PageHeader
          sectionLabel="Investigation Details"
          title={`${inv.zendeskTicketId} — ${inv.subject}`}
          description={`Correlation ID ${inv.correlationId} · Reported by ${inv.customerName} (${inv.customerEmail})`}
          actions={
            <select
              aria-label="Select investigation"
              value={inv.id}
              onChange={(e) => onSelectInvestigation(e.target.value)}
              className="h-9 max-w-[260px] rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#17324F]"
            >
              {investigations.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.zendeskTicketId} · {item.subject.slice(0, 38)}
                </option>
              ))}
            </select>
          }
        />

        {/* Status Summary Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-[11px] font-bold uppercase tracking-wide text-[#718096]">
              Investigation State
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge label={inv.investigationStatus} />
              {inv.policyDecision && <StatusBadge label={inv.policyDecision} showIcon={false} />}
            </div>
          </div>
          <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-[11px] font-bold uppercase tracking-wide text-[#718096]">
              Deterministic Classification
            </div>
            <div className="mt-1.5 text-xs font-bold text-[#17324F]">
              {inv.classification.category}
            </div>
            <div className="text-[11px] text-[#718096]">
              {inv.classification.technicalService} · {inv.classification.priority.toUpperCase()}
            </div>
          </div>
          <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-[11px] font-bold uppercase tracking-wide text-[#718096]">
              Identified Device
            </div>
            <div className="mt-1.5 font-mono text-xs font-bold text-[#17324F]">
              {invDevice?.hostname ?? 'Unidentified Endpoint'}
            </div>
            <div className="mt-1">
              <StatusBadge label={inv.deviceIdentificationStatus} showIcon={false} />
            </div>
          </div>
          <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-[11px] font-bold uppercase tracking-wide text-[#718096]">
              Zendesk Synchronization
            </div>
            <div className="mt-1.5 font-mono text-xs font-bold text-[#0B3B66]">
              {invTicket?.externalTicketId ?? inv.zendeskTicketId} ({invTicket?.status ?? 'open'})
            </div>
            <div className="text-[11px] text-[#718096]">
              Mode: {invTicket?.syncMode ?? 'local-dev-ledger'}
            </div>
          </div>
        </div>

        {/* Policy / Admin Remediation Controls */}
        {(inv.investigationStatus === 'awaiting_approval' || invTask?.status === 'queued') && (
          <div className="rounded-[12px] border border-[#F2DFAA] bg-[#FFFBEB] p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-sm font-bold text-[#17324F]">
                  Policy-Gated Remediation Approval Required
                </h2>
                <p className="mt-1 text-xs text-[#718096]">
                  {inv.policyReason ??
                    'Administrator authorization is required prior to endpoint execution and independent verification.'}
                </p>
              </div>
              <StatusBadge label={inv.policyDecision ?? 'AWAITING_APPROVAL'} />
            </div>

            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="text"
                placeholder="Optional technician / verification note..."
                value={operatorNote}
                onChange={(e) => setOperatorNote(e.target.value)}
                className="h-9 flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#17324F]"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={actorRole !== 'admin' || actionBusyId !== null}
                  onClick={() => void handleAction(inv.id, 'approve_and_verify')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B3B66] px-3.5 text-xs font-semibold text-white hover:bg-[#092e50] disabled:opacity-45"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Approve, Execute & Verify</span>
                </button>
                <button
                  type="button"
                  disabled={actorRole !== 'admin' || actionBusyId !== null}
                  onClick={() => void handleAction(inv.id, 'simulate_remediation_fail')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#F2DFAA] bg-white px-3 text-xs font-semibold text-[#C18A16] hover:bg-[#FFF5D8] disabled:opacity-45"
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Simulate Failure → Escalate</span>
                </button>
                <button
                  type="button"
                  disabled={actorRole !== 'admin' || actionBusyId !== null}
                  onClick={() => void handleAction(inv.id, 'reject_and_escalate')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#F6C8CC] bg-[#FCEBED] px-3 text-xs font-semibold text-[#C63D46] hover:bg-[#f7d8dc] disabled:opacity-45"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reject & Escalate</span>
                </button>
              </div>
            </div>
            {actorRole !== 'admin' && (
              <p className="mt-2 text-[11px] font-medium text-[#C18A16]">
                Switch role to Admin in the header to authorize or reject remediation.
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Timeline + Diagnostics + Verification */}
          <div className="space-y-6 xl:col-span-2">
            {/* Correlated Activity Timeline */}
            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5">
              <h2 className="font-display text-sm font-bold text-[#17324F]">
                Correlated Workflow Timeline
              </h2>
              <div className="mt-4 space-y-3">
                {inv.timeline.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-start gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                  >
                    <StatusBadge label={evt.status} showIcon={false} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#17324F]">{evt.title}</span>
                        <span className="font-mono text-[11px] tabular-nums text-[#718096]">
                          {formatUtcDateTime(evt.timestamp)}
                        </span>
                      </div>
                      <p className="mt-1 text-[#718096]">{evt.detail}</p>
                      <div className="mt-1 font-mono text-[10px] text-[#718096]">
                        Stage: {evt.stage} · Actor: {evt.actor}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* MTS Agent Diagnostic Sessions */}
            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5">
              <h2 className="font-display text-sm font-bold text-[#17324F]">
                MTS Agent Diagnostic Findings
              </h2>
              {invSessions.length === 0 ? (
                <p className="mt-2 text-xs text-[#718096]">
                  No automated endpoint diagnostic sessions executed for this ticket.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {invSessions.map((sess) => (
                    <div key={sess.id} className="space-y-2 rounded-lg border border-[#E2E8F0] p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#0B3B66]">
                          {sess.id} · Suite: {sess.moduleSuite}
                        </span>
                        <span className="font-mono text-[11px] text-[#718096]">
                          {sess.durationMs}ms · {formatUtcDateTime(sess.executedAt)}
                        </span>
                      </div>
                      {sess.findings.map((f) => (
                        <div key={f.id} className="rounded bg-[#F8FAFC] p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[#17324F]">
                              {f.problemCode}
                            </span>
                            <StatusBadge label={f.severity} showIcon={false} />
                          </div>
                          <p className="mt-1 text-[#17324F]">{f.summary}</p>
                          {f.evidence.length > 0 && (
                            <ul className="mt-1.5 list-disc pl-4 text-[11px] text-[#718096]">
                              {f.evidence.map((ev) => (
                                <li key={ev}>{ev}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Verification Engine Outcome */}
            {invVerification && (
              <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-[#17324F]">
                    Independent Verification Engine Result
                  </h2>
                  <StatusBadge label={invVerification.outcome} />
                </div>
                <p className="mt-2 text-xs text-[#17324F]">{invVerification.summary}</p>
                <div className="mt-3 space-y-2">
                  {invVerification.checks.map((chk) => (
                    <div
                      key={chk.name}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#17324F]">{chk.name}</div>
                        <div className="text-[11px] text-[#718096]">{chk.detail}</div>
                      </div>
                      <StatusBadge label={chk.passed ? 'verified' : 'failed'} showIcon={false} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: AI Proposal, Notes Boundary, Notifications, Escalation */}
          <div className="space-y-6">
            {/* OpenCode AI Proposal */}
            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#17324F]">
                  OpenCode AI Analysis
                </h3>
                <StatusBadge label={inv.aiAnalysisStatus} showIcon={false} />
              </div>
              {inv.aiProposal ? (
                <div className="mt-3 space-y-2 text-xs">
                  <div className="font-semibold text-[#17324F]">{inv.aiProposal.summary}</div>
                  <p className="text-[#718096]">{inv.aiProposal.probableCause}</p>
                  <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 font-mono text-[11px]">
                    Module: {inv.aiProposal.recommendedModuleId ?? 'Human Escalation'}
                    <br />
                    Confidence: {Math.round(inv.aiProposal.confidence * 100)}% · Provider:{' '}
                    {inv.aiProposal.runtimeProvider}
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-[#718096]">
                  {inv.aiAnalysisStatus === 'unavailable_deterministic_fallback'
                    ? 'AI runtime unavailable; deterministic classification & policy workflow proceeded cleanly.'
                    : 'Deterministic workflow profile active.'}
                </p>
              )}
            </div>

            {/* Escalation Handoff */}
            {invEscalation && (
              <div className="rounded-[12px] border border-[#F6C8CC] bg-[#FCEBED]/50 p-5 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[#C63D46]">
                    Escalated to Human Support
                  </h3>
                  <UserCheck className="h-4 w-4 text-[#C63D46]" aria-hidden="true" />
                </div>
                <p className="mt-2 font-semibold text-[#17324F]">
                  Assigned: {invEscalation.assignedTechnician}
                </p>
                <p className="mt-1 text-[#718096]">{invEscalation.reason}</p>
                <pre className="mt-2 whitespace-pre-wrap rounded border border-[#F6C8CC] bg-white p-2.5 font-mono text-[11px] text-[#17324F]">
                  {invEscalation.handoffSummary}
                </pre>
              </div>
            )}

            {/* Zendesk Internal Notes vs Customer Comments */}
            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 text-xs">
              <h3 className="font-display text-sm font-bold text-[#17324F]">
                Zendesk Note Separation
              </h3>
              <div className="mt-3 space-y-3">
                <div>
                  <div className="font-bold uppercase tracking-wide text-[#718096]">
                    Internal Technician Notes (Private)
                  </div>
                  {(invTicket?.internalNotes ?? []).length === 0 ? (
                    <p className="mt-1 text-[#718096]">{invTicket?.technicianNotes ?? 'None logged.'}</p>
                  ) : (
                    <ul className="mt-1 space-y-1.5">
                      {invTicket?.internalNotes?.map((note) => (
                        <li key={note.id} className="rounded bg-[#F8FAFC] p-2 text-[#17324F]">
                          {note.body}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <div className="font-bold uppercase tracking-wide text-[#16797F]">
                    Customer-Visible Comments
                  </div>
                  {(invTicket?.customerComments ?? []).length === 0 ? (
                    <p className="mt-1 text-[#718096]">No public comments posted yet.</p>
                  ) : (
                    <ul className="mt-1 space-y-1.5">
                      {invTicket?.customerComments?.map((c) => (
                        <li
                          key={c.id}
                          className="rounded border border-[#BBE4E0] bg-[#E3F4F2]/40 p-2 text-[#17324F]"
                        >
                          {c.body}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {/* Customer Notification Ledger */}
            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 text-xs">
              <h3 className="font-display text-sm font-bold text-[#17324F]">
                Customer Notifications ({invNotifs.length})
              </h3>
              <div className="mt-2 space-y-2">
                {invNotifs.map((n) => (
                  <div key={n.id} className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#17324F]">
                        {n.eventType.replaceAll('_', ' ')}
                      </span>
                      <StatusBadge label={n.deliveryStatus} showIcon={false} />
                    </div>
                    <p className="mt-1 text-[#718096]">{n.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* ============================================================================
   * 4. DIAGNOSTIC RESULTS
   * ==========================================================================*/
  if (mode === 'support-diagnostics') {
    return (
      <section className="space-y-4">
        <PageHeader
          sectionLabel="Intelligent Support"
          title="Diagnostic Results"
          description="Sanitized MTS Agent telemetry and structured findings captured during automated incident triage."
        />
        {diagnosticSessions.length === 0 ? (
          <EmptyState
            icon={Stethoscope}
            title="No diagnostic sessions recorded"
            description="Diagnostic sessions appear automatically when customer support requests identify an online endpoint."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {diagnosticSessions.map((sess) => {
              const dev = deviceMap.get(sess.deviceId);
              return (
                <div
                  key={sess.id}
                  className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-[#0B3B66]">
                        {dev?.hostname ?? sess.deviceId} · {sess.moduleSuite.toUpperCase()}
                      </div>
                      <div className="text-[#718096]">
                        {sess.issueCategory} · {formatUtcDateTime(sess.executedAt)}
                      </div>
                    </div>
                    <StatusBadge label={sess.status} />
                  </div>
                  <div className="mt-3 space-y-2">
                    {sess.findings.map((f) => (
                      <div key={f.id} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#17324F]">
                            {f.problemCode}
                          </span>
                          <StatusBadge label={f.severity} showIcon={false} />
                        </div>
                        <p className="mt-1 text-[#17324F]">{f.summary}</p>
                        {f.errorCodes.length > 0 && (
                          <div className="mt-1.5 font-mono text-[11px] text-[#718096]">
                            Codes: {f.errorCodes.join(', ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => openDetails(sess.supportRequestId)}
                    className="mt-3 text-xs font-semibold text-[#0B3B66] hover:text-[#16797F]"
                  >
                    Open correlated investigation →
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  /* ============================================================================
   * 5. AI ANALYSIS
   * ==========================================================================*/
  if (mode === 'support-ai') {
    return (
      <section className="space-y-4">
        <PageHeader
          sectionLabel="Intelligent Support"
          title="AI Analysis (OpenCode Runtime)"
          description="Proposals generated by the OpenCode AI adapter — schema-validated and strictly constrained to approved MTS Policy Engine modules."
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {investigations.map((inv) => (
            <div key={inv.id} className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono font-bold text-[#0B3B66]">{inv.zendeskTicketId}</div>
                  <h3 className="mt-0.5 font-display text-sm font-bold text-[#17324F]">
                    {inv.subject}
                  </h3>
                </div>
                <StatusBadge label={inv.aiAnalysisStatus} />
              </div>

              {inv.aiProposal ? (
                <div className="mt-3 space-y-2">
                  <p className="text-[#17324F]">
                    <span className="font-semibold">Probable Cause:</span>{' '}
                    {inv.aiProposal.probableCause}
                  </p>
                  <p className="text-[#718096]">
                    <span className="font-semibold text-[#17324F]">Recommended Action:</span>{' '}
                    {inv.aiProposal.recommendedAction}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-[11px]">
                    <span>Module: {inv.aiProposal.recommendedModuleId ?? 'Manual Review'}</span>
                    <span>
                      {inv.aiProposal.runtimeProvider} · {Math.round(inv.aiProposal.confidence * 100)}%
                    </span>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-[#718096]">
                  Status: {inv.aiAnalysisStatus.replaceAll('_', ' ')}.{' '}
                  {inv.classification.rationale}
                </p>
              )}

              <button
                type="button"
                onClick={() => openDetails(inv.id)}
                className="mt-3 text-xs font-semibold text-[#0B3B66] hover:text-[#16797F]"
              >
                Inspect full policy & timeline →
              </button>
            </div>
          ))}
        </div>
      </section>
    );
  }

  /* ============================================================================
   * 6. REMEDIATION APPROVALS
   * ==========================================================================*/
  if (mode === 'support-approvals') {
    const gated = investigations.filter((i) => i.investigationStatus === 'awaiting_approval');
    return (
      <section className="space-y-4">
        <PageHeader
          sectionLabel="Intelligent Support"
          title="Remediation Approvals"
          description="High-risk (Level 3/4) support automations blocked by the Policy Engine until an administrator signs off."
        />
        {gated.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No pending remediation approvals"
            description="All policy-gated support automations have been reviewed."
          />
        ) : (
          <div className="space-y-4">
            {gated.map((inv) => {
              const dev = inv.identifiedDeviceId ? deviceMap.get(inv.identifiedDeviceId) : null;
              const task = inv.linkedTaskId ? taskMap.get(inv.linkedTaskId) : null;
              return (
                <div
                  key={inv.id}
                  className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#0B3B66]">
                          {inv.zendeskTicketId}
                        </span>
                        <span className="font-semibold text-[#17324F]">{inv.subject}</span>
                      </div>
                      <div className="mt-1 text-[#718096]">
                        Endpoint: {dev?.hostname ?? 'Unknown'} · Module:{' '}
                        <span className="font-mono font-semibold text-[#17324F]">
                          {task?.moduleId ?? inv.classification.recommendedModuleId}
                        </span>{' '}
                        (Risk Level {task?.riskLevel ?? 3})
                      </div>
                      <p className="mt-1.5 text-[#718096]">{inv.policyReason}</p>
                    </div>
                    <StatusBadge label="awaiting_approval" />
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={actorRole !== 'admin' || actionBusyId !== null}
                      onClick={() => void handleAction(inv.id, 'approve_and_verify')}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B3B66] px-3.5 text-xs font-semibold text-white hover:bg-[#092e50] disabled:opacity-45"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Approve, Execute & Verify</span>
                    </button>
                    <button
                      type="button"
                      disabled={actorRole !== 'admin' || actionBusyId !== null}
                      onClick={() => void handleAction(inv.id, 'reject_and_escalate')}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#F6C8CC] bg-[#FCEBED] px-3.5 text-xs font-semibold text-[#C63D46] hover:bg-[#f7d8dc] disabled:opacity-45"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reject & Escalate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openDetails(inv.id)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#17324F] hover:bg-[#F8FAFC]"
                    >
                      <span>Open Investigation</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  /* ============================================================================
   * 7. AUTOMATION MONITOR
   * ==========================================================================*/
  if (mode === 'support-monitor') {
    return (
      <section className="space-y-4">
        <PageHeader
          sectionLabel="Intelligent Support"
          title="Automation Monitor"
          description="Live pipeline telemetry across support task execution, verification checks, and Zendesk synchronization queues."
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5">
            <h2 className="font-display text-sm font-bold text-[#17324F]">
              Zendesk Synchronization Queue ({zendeskSyncQueue.length})
            </h2>
            <div className="mt-3 space-y-2.5 text-xs">
              {zendeskSyncQueue.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-mono font-semibold text-[#17324F]">
                      {item.operation} · Retries: {item.retryCount}
                    </div>
                    <div className="text-[#718096]">{item.summary}</div>
                    {item.lastError && (
                      <div className="mt-0.5 text-[#C63D46]">{item.lastError}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={item.status} />
                    {item.status === 'queued_retry' && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleAction(item.supportRequestId, 'retry_zendesk_sync')
                        }
                        className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 font-semibold text-[#0B3B66] hover:bg-[#EAF3FC]"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>Retry</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5">
            <h2 className="font-display text-sm font-bold text-[#17324F]">
              Verification Engine Outcomes ({verificationRecords.length})
            </h2>
            <div className="mt-3 space-y-2.5 text-xs">
              {verificationRecords.map((ver) => (
                <div
                  key={ver.id}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#0B3B66]">
                      {deviceMap.get(ver.deviceId)?.hostname ?? ver.deviceId}
                    </span>
                    <StatusBadge label={ver.outcome} />
                  </div>
                  <p className="mt-1 text-[#17324F]">{ver.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* ============================================================================
   * 8. ESCALATED INCIDENTS
   * ==========================================================================*/
  if (mode === 'support-escalations') {
    return (
      <section className="space-y-4">
        <PageHeader
          sectionLabel="Intelligent Support"
          title="Escalated Incidents"
          description="Incidents routed to human technical support when devices are offline, policies block execution, or verification fails."
        />
        {escalations.length === 0 ? (
          <EmptyState
            icon={AlertTriangle}
            title="No escalated support incidents"
            description="Escalations appear here with structured diagnostic context when automated remediation cannot resolve an incident."
          />
        ) : (
          <div className="space-y-4">
            {escalations.map((esc) => (
              <div
                key={esc.id}
                className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#C63D46]">
                        {esc.zendeskTicketId}
                      </span>
                      <span className="font-semibold text-[#17324F]">
                        Assigned: {esc.assignedTechnician}
                      </span>
                    </div>
                    <p className="mt-1 text-[#17324F]">{esc.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-[#718096]" aria-hidden="true" />
                    <span className="font-mono text-[11px] text-[#718096]">
                      {formatUtcDateTime(esc.createdAt)}
                    </span>
                  </div>
                </div>
                <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-[11px] text-[#17324F]">
                  {esc.handoffSummary}
                </pre>
                <button
                  type="button"
                  onClick={() => openDetails(esc.supportRequestId)}
                  className="mt-3 text-xs font-semibold text-[#0B3B66] hover:text-[#16797F]"
                >
                  Open full investigation →
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  /* ============================================================================
   * 9. RESOLUTION HISTORY
   * ==========================================================================*/
  const resolved = investigations.filter((i) => i.investigationStatus === 'resolved');
  return (
    <section className="space-y-4">
      <PageHeader
        sectionLabel="Intelligent Support"
        title="Resolution History"
        description="Support incidents verified by the independent Verification Engine with Zendesk tickets marked solved."
      />
      {resolved.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No verified resolutions yet"
          description="Only incidents passing independent Verification Engine checks appear here."
        />
      ) : (
        <DataTable
          columns={queueColumns}
          rows={resolved}
          rowKey={(i) => i.id}
          onRowClick={(i) => openDetails(i.id)}
        />
      )}
    </section>
  );
}
