'use client';

import { useMemo, useState } from 'react';
import { Calendar, ExternalLink, Grid, Link2, List, Ticket, Wrench } from 'lucide-react';
import type { EnrolledDevice, ZendeskTicketRecord } from '@/lib/mts/types';
import { formatUtcDateTime } from '@/lib/utils';
import { DataTable, type DataColumn } from '../ui/DataTable';
import { ModalDialog } from '../ui/ModalDialog';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState } from '../ui/States';
import { StatusBadge } from '../ui/StatusBadge';

interface IncidentsViewProps {
  mode: 'incidents' | 'zendesk' | 'connectwise';
  tickets: ZendeskTicketRecord[];
  devices: EnrolledDevice[];
  globalSearch: string;
}

const VIEW_TABS = [
  { id: 'all', label: 'All views' },
  { id: 'pending_human', label: 'Pending human' },
  { id: 'escalated', label: 'Escalated' },
  { id: 'solved', label: 'Solved' },
  { id: 'open', label: 'Open' },
] as const;

export function IncidentsView({ mode, tickets, devices, globalSearch }: IncidentsViewProps) {
  const [viewLayout, setViewLayout] = useState<'grid' | 'list'>('grid');
  const [viewTab, setViewTab] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [deviceFilter, setDeviceFilter] = useState<string>('all');
  const [selectedTicket, setSelectedTicket] = useState<ZendeskTicketRecord | null>(null);

  const deviceMap = useMemo(() => new Map(devices.map((d) => [d.id, d])), [devices]);
  const combinedSearch = globalSearch.trim().toLowerCase();

  const categories = useMemo(
    () =>
      Array.from(
        new Set(tickets.map((t) => t.issueCategory || 'Automation Verification'))
      ),
    [tickets]
  );

  const assignees = useMemo(
    () =>
      Array.from(
        new Set(tickets.map((t) => t.assignedTechnician || 'MTS Automation Engine'))
      ),
    [tickets]
  );

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (viewTab !== 'all' && t.status !== viewTab) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (
        categoryFilter !== 'all' &&
        (t.issueCategory || 'Automation Verification') !== categoryFilter
      ) {
        return false;
      }
      if (
        assigneeFilter !== 'all' &&
        (t.assignedTechnician || 'MTS Automation Engine') !== assigneeFilter
      ) {
        return false;
      }
      if (deviceFilter !== 'all' && t.deviceId !== deviceFilter) return false;
      if (combinedSearch) {
        const hay =
          `${t.externalTicketId} ${t.subject} ${t.correlationKey} ${t.verificationResult}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [tickets, viewTab, statusFilter, categoryFilter, assigneeFilter, deviceFilter, combinedSearch]);

  if (mode === 'connectwise') {
    return (
      <section className="space-y-6">
        <PageHeader
          sectionLabel="Service Management"
          title="ConnectWise Integration"
          description="Planned RMM/PSA correlation connector complementing ConnectWise Manage without duplicating PSA billing or ticketing."
        />

        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF3FC] text-[#123B68]">
                <Link2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#17324F]">
                  ConnectWise Manage / Automate Connector
                </h2>
                <p className="text-xs text-[#718096]">
                  Environment credentials not configured in this local workspace.
                </p>
              </div>
            </div>
            <StatusBadge label="Configuration Required" tone="warning" />
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div className="font-semibold text-[#17324F]">Configuration Boundary</div>
              <p className="mt-1 text-[#718096]">
                ConnectWise API client IDs and company secrets remain strictly server-side via Key Vault / environment variables.
              </p>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div className="font-semibold text-[#17324F]">Device Correlation</div>
              <p className="mt-1 text-[#718096]">
                Hardware TPM fingerprints map MTS Agent records to ConnectWise Configuration Items.
              </p>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div className="font-semibold text-[#17324F]">Active PSA Mode</div>
              <p className="mt-1 text-[#718096]">
                Zendesk correlation ledger is currently active for automated Verification Engine outcomes.
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const columns: DataColumn<ZendeskTicketRecord>[] = [
    {
      key: 'id',
      header: 'Ticket ID',
      render: (t) => (
        <div>
          <div className="font-mono text-xs font-bold text-[#0B3B66]">{t.externalTicketId}</div>
          <div className="font-mono text-[10px] text-[#718096]">{t.syncMode}</div>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Title & Device',
      render: (t) => (
        <div>
          <div className="font-semibold text-[#17324F]">{t.subject}</div>
          <div className="text-xs text-[#718096]">
            {deviceMap.get(t.deviceId)?.hostname ?? t.deviceId} ·{' '}
            {t.issueCategory ?? 'Automation Verification'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => <StatusBadge label={t.status} />,
    },
    {
      key: 'assignee',
      header: 'Assigned Technician',
      render: (t) => (
        <span className="text-xs text-[#17324F]">
          {t.assignedTechnician ?? 'MTS Automation Engine'}
        </span>
      ),
    },
    {
      key: 'updated',
      header: 'Updated',
      align: 'right',
      render: (t) => (
        <span className="font-mono text-xs tabular-nums text-[#718096]">
          {formatUtcDateTime(t.updatedAt)}
        </span>
      ),
    },
  ];

  return (
    <section className="space-y-4">
      <PageHeader
        sectionLabel={mode === 'zendesk' ? 'Zendesk' : 'Service Management'}
        title={mode === 'zendesk' ? 'Zendesk Tickets' : 'Incidents & Escalations'}
        description="Idempotent verification outcomes, human escalations, and remediation state stay correlated with Zendesk."
      />

      {/* Signature Saved-View Tabs + Grid/List Toggle matching screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {VIEW_TABS.map((tab) => {
            const active = viewTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewTab(tab.id)}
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

        <div className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setViewLayout('grid')}
            aria-label="Card grid view"
            className={`flex h-7 w-8 items-center justify-center rounded-md transition-colors ${
              viewLayout === 'grid' ? 'bg-[#0B3B66] text-white' : 'text-[#718096] hover:text-[#17324F]'
            }`}
          >
            <Grid className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setViewLayout('list')}
            aria-label="Table list view"
            className={`flex h-7 w-8 items-center justify-center rounded-md transition-colors ${
              viewLayout === 'list' ? 'bg-[#0B3B66] text-white' : 'text-[#718096] hover:text-[#17324F]'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 4-Column White Filter Strip matching screenshot */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <select
          aria-label="Filter by ticket status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#17324F]"
        >
          <option value="all">All statuses</option>
          <option value="pending_human">Pending human</option>
          <option value="escalated">Escalated</option>
          <option value="open">Open</option>
          <option value="in_progress">In progress</option>
          <option value="solved">Solved</option>
        </select>

        <select
          aria-label="Filter by affected device"
          value={deviceFilter}
          onChange={(e) => setDeviceFilter(e.target.value)}
          className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#17324F]"
        >
          <option value="all">All endpoints</option>
          {devices.map((d) => (
            <option key={d.id} value={d.id}>
              {d.hostname}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by issue category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#17324F]"
        >
          <option value="all">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by assigned technician"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#17324F]"
        >
          <option value="all">Anyone</option>
          {assignees.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>

      {filteredTickets.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="No correlated Zendesk tickets"
          description="Complete or fail a queued automation task to trigger Verification Engine Zendesk synchronization."
        />
      ) : viewLayout === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTickets.map((t) => {
            const dev = deviceMap.get(t.deviceId);
            return (
              <div
                key={t.id}
                onClick={() => setSelectedTicket(t)}
                className="flex cursor-pointer flex-col justify-between rounded-[12px] border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-[#0B3B66]/40"
              >
                <div>
                  <StatusBadge label={t.status} showIcon={false} />
                  <h3 className="mt-2.5 line-clamp-1 font-display text-[15px] font-bold text-[#17324F]">
                    {t.subject}
                  </h3>
                  <div className="mt-1 text-xs text-[#718096]">
                    {dev?.hostname ?? t.deviceId} · {t.assignedTechnician ?? 'Unassigned'}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#718096]">
                    {t.externalTicketId} · {formatUtcDateTime(t.updatedAt)}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 pt-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F4F7FA] px-2.5 py-1 text-[11px] font-medium text-[#718096]">
                    <Calendar className="h-3 w-3" aria-hidden="true" />
                    <span>{t.syncMode === 'live-zendesk-api' ? 'Zendesk Live' : 'Local Ledger'}</span>
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedTicket(t);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#17324F] hover:bg-[#F8FAFC]"
                  >
                    <Wrench className="h-3 w-3 text-[#718096]" aria-hidden="true" />
                    <span>Inspect</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={filteredTickets}
          rowKey={(t) => t.id}
          onRowClick={setSelectedTicket}
        />
      )}

      <ModalDialog
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket?.externalTicketId ?? ''}
        subtitle={selectedTicket?.subject}
        maxWidthClass="max-w-2xl"
      >
        {selectedTicket && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="flex items-center gap-2">
                <StatusBadge label={selectedTicket.status} />
                <span className="font-mono text-[#718096]">{selectedTicket.correlationKey}</span>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#168B8B]">
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                {selectedTicket.syncMode}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <h4 className="font-bold uppercase tracking-wide text-[#718096]">
                  Diagnostic Findings
                </h4>
                <p className="mt-1 text-[#17324F]">{selectedTicket.diagnosticFindings}</p>
              </div>
              <div>
                <h4 className="font-bold uppercase tracking-wide text-[#718096]">
                  Attempted Remediation
                </h4>
                <p className="mt-1 font-mono text-[#17324F]">
                  {selectedTicket.attemptedRemediation}
                </p>
              </div>
              <div>
                <h4 className="font-bold uppercase tracking-wide text-[#718096]">
                  Verification Engine Result
                </h4>
                <p className="mt-1 text-[#17324F]">{selectedTicket.verificationResult}</p>
              </div>
              {selectedTicket.technicianNotes && (
                <div>
                  <h4 className="font-bold uppercase tracking-wide text-[#718096]">
                    Technician Notes
                  </h4>
                  <p className="mt-1 text-[#17324F]">{selectedTicket.technicianNotes}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </ModalDialog>
    </section>
  );
}
