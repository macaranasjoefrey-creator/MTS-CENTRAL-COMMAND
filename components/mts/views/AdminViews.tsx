'use client';

import { useState } from 'react';
import {
  Bell,
  Bot,
  CheckCircle2,
  RefreshCw,
  ScrollText,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import type { ProviderHealthStatus } from '@/lib/mts/ai/providers';
import type {
  AiRuntimeSettings,
  AuditLogEntry,
  AutomationTask,
  EnrolledDevice,
  OperatorRole,
  ZendeskTicketRecord,
} from '@/lib/mts/types';
import { formatUtcDateTime } from '@/lib/utils';
import { DataTable, type DataColumn } from '../ui/DataTable';
import { PageHeader } from '../ui/PageHeader';
import { FilterBar, SearchBar } from '../ui/SearchAndFilter';
import { EmptyState } from '../ui/States';
import { StatusBadge } from '../ui/StatusBadge';
import type { NavSectionId } from '../ui/navTypes';

/* ------------------------------------------------------------------ */
/* AI Configuration View                                              */
/* ------------------------------------------------------------------ */
interface AiConfigViewProps {
  aiSettings: AiRuntimeSettings;
  providers: ProviderHealthStatus[];
  actorRole: OperatorRole;
  onSaveAiSettings: (next: Omit<AiRuntimeSettings, 'lastSuccessfulInferenceAt'>) => Promise<void>;
}

export function AiConfigView({
  aiSettings,
  providers: initialProviders,
  actorRole,
  onSaveAiSettings,
}: AiConfigViewProps) {
  const [providers, setProviders] = useState<ProviderHealthStatus[]>(initialProviders);
  const [probing, setProbing] = useState(false);

  const [diagnosticsEnabled, setDiagnosticsEnabled] = useState(aiSettings.diagnosticsEnabled);
  const [preferredProvider, setPreferredProvider] = useState(aiSettings.preferredProvider);
  const [selectedModel, setSelectedModel] = useState(aiSettings.selectedModel);
  const [timeoutSeconds, setTimeoutSeconds] = useState(aiSettings.timeoutSeconds);
  const [requireHumanApprovalLevel3, setRequireHumanApprovalLevel3] = useState(
    aiSettings.requireHumanApprovalLevel3
  );
  const [saving, setSaving] = useState(false);

  const handleProbe = async () => {
    setProbing(true);
    try {
      const res = await fetch('/api/v1/diagnostics/providers');
      if (res.ok) {
        const data = await res.json();
        setProviders(data.providers ?? []);
      }
    } finally {
      setProbing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveAiSettings({
        diagnosticsEnabled,
        preferredProvider,
        selectedModel,
        timeoutSeconds,
        requireHumanApprovalLevel3,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6">
      <PageHeader
        sectionLabel="Administration"
        title="AI Configuration (OpenCode & Providers)"
        description="Manage non-secret OpenCode local runtime routing, model defaults, timeout bounds, and human-in-the-loop safety gates."
        actions={
          <button
            type="button"
            onClick={() => void handleProbe()}
            disabled={probing}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#17324F] hover:bg-[#F8FAFC]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Test Provider Connectivity</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {providers.map((p) => (
          <div key={p.id} className="rounded-[12px] border border-[#E2E8F0] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#17324F]">
                <Bot className="h-4 w-4 text-[#123B68]" aria-hidden="true" />
                <span>{p.label}</span>
              </div>
              <StatusBadge
                label={p.available ? 'Connected' : 'Unavailable'}
                tone={p.available ? 'success' : 'warning'}
              />
            </div>
            <div className="mt-2 font-mono text-xs text-[#718096]">
              Endpoint: {p.endpoint} {p.latencyMs !== null ? `(${p.latencyMs}ms)` : ''}
            </div>
            <p className="mt-1.5 text-xs text-[#718096]">{p.detail}</p>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-[12px] border border-[#E2E8F0] bg-white p-5"
      >
        <h2 className="font-display text-base font-semibold text-[#17324F]">
          Runtime & Policy Controls
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="ai-prov" className="block text-xs font-semibold text-[#718096]">
              Preferred AI Provider
            </label>
            <select
              id="ai-prov"
              value={preferredProvider}
              onChange={(e) =>
                setPreferredProvider(e.target.value as AiRuntimeSettings['preferredProvider'])
              }
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#17324F]"
            >
              <option value="auto">Auto Failover (OpenCode → Ollama → Gemini)</option>
              <option value="opencode">OpenCode Local Server (localhost:4096)</option>
              <option value="ollama">Ollama Local Inference (localhost:11434)</option>
              <option value="gemini">Hosted Gemini Server-Side Adapter</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ai-model" className="block text-xs font-semibold text-[#718096]">
              Default Local Model Identifier
            </label>
            <input
              id="ai-model"
              type="text"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 font-mono text-xs text-[#17324F]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ai-timeout" className="block text-xs font-semibold text-[#718096]">
              Inference Timeout (Seconds)
            </label>
            <input
              id="ai-timeout"
              type="number"
              min={5}
              max={120}
              value={timeoutSeconds}
              onChange={(e) => setTimeoutSeconds(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 font-mono text-xs text-[#17324F]"
            />
          </div>

          <div className="flex flex-col justify-center gap-2.5 pt-2 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-[#17324F]">
              <input
                type="checkbox"
                checked={diagnosticsEnabled}
                onChange={(e) => setDiagnosticsEnabled(e.target.checked)}
              />
              <span>Enable AI Diagnostic Proposal Generation</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-medium text-[#17324F]">
              <input
                type="checkbox"
                checked={requireHumanApprovalLevel3}
                onChange={(e) => setRequireHumanApprovalLevel3(e.target.checked)}
              />
              <span>Enforce Human Approval Gate for AI Risk Level 3+ Proposals</span>
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-4 text-xs text-[#718096]">
          <span>
            API keys and provider secrets are managed exclusively via server environment variables
            (never stored or displayed in browser state).
          </span>
          <button
            type="submit"
            disabled={saving || actorRole !== 'admin'}
            className="min-h-[38px] shrink-0 rounded-lg bg-[#123B68] px-4 font-semibold text-white hover:bg-[#0B315C] disabled:opacity-45"
          >
            {saving ? 'Saving…' : 'Save Configuration'}
          </button>
        </div>
      </form>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Audit Logs View                                                    */
/* ------------------------------------------------------------------ */
export function AuditLogsView({
  auditLogs,
  globalSearch,
}: {
  auditLogs: AuditLogEntry[];
  globalSearch: string;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const query = (localSearch || globalSearch).trim().toLowerCase();

  const filtered = auditLogs.filter((a) => {
    if (!query) return true;
    return `${a.actor} ${a.action} ${a.detail} ${a.targetId}`.toLowerCase().includes(query);
  });

  const columns: DataColumn<AuditLogEntry>[] = [
    {
      key: 'time',
      header: 'Timestamp (UTC)',
      render: (a) => (
        <span className="font-mono text-xs tabular-nums text-[#718096]">
          {formatUtcDateTime(a.createdAt)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (a) => (
        <div>
          <div className="text-xs font-semibold text-[#17324F]">{a.actor}</div>
          <div className="text-[11px] text-[#718096]">{a.actorRole}</div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (a) => (
        <span className="font-mono text-xs font-semibold text-[#123B68]">{a.action}</span>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (a) => <StatusBadge label={a.outcome} />,
    },
    {
      key: 'detail',
      header: 'Details',
      render: (a) => <span className="text-xs text-[#17324F]">{a.detail}</span>,
    },
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        sectionLabel="Administration"
        title="Immutable Audit Logs"
        description="Organization-scoped ledger of token issuance, device enrollments, policy evaluations, human approvals, and Zendesk synchronization."
      />
      <FilterBar>
        <SearchBar
          value={localSearch}
          onChange={setLocalSearch}
          placeholder="Search actor, action, target ID, detail…"
          className="w-full sm:w-[280px]"
        />
      </FilterBar>
      {filtered.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No matching audit records"
          description="Adjust your search query to inspect recorded events."
        />
      ) : (
        <DataTable columns={columns} rows={filtered} rowKey={(a) => a.id} />
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Notifications Center View                                          */
/* ------------------------------------------------------------------ */
export function NotificationsCenterView({
  pendingTasks,
  attentionDevices,
  escalatedTickets,
  onNavigate,
}: {
  pendingTasks: AutomationTask[];
  attentionDevices: EnrolledDevice[];
  escalatedTickets: ZendeskTicketRecord[];
  onNavigate: (s: NavSectionId) => void;
}) {
  const total = pendingTasks.length + attentionDevices.length + escalatedTickets.length;

  return (
    <section className="space-y-6">
      <PageHeader
        sectionLabel="Workspace"
        title="Alert & Notification Center"
        description="Consolidated view of policy-gated approvals, offline or degraded endpoints, and escalated incidents."
      />

      {total === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="All clear"
          description="No pending approvals, offline endpoints, or incident escalations require action."
        />
      ) : (
        <div className="space-y-3">
          {pendingTasks.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-4 rounded-[12px] border border-[#F2DFAA] bg-white p-4"
            >
              <div className="text-xs">
                <div className="font-semibold text-[#17324F]">
                  Approval Required: {t.moduleName}
                </div>
                <div className="mt-0.5 text-[#718096]">
                  {t.id} · Target {t.targetLabel} · Requested by {t.requestedBy}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('approvals')}
                className="rounded-lg bg-[#123B68] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Review
              </button>
            </div>
          ))}

          {attentionDevices.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between gap-4 rounded-[12px] border border-[#E2E8F0] bg-white p-4"
            >
              <div className="flex items-center gap-3 text-xs">
                <Bell className="h-4 w-4 text-[#C63D46]" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-[#17324F]">
                    Endpoint {d.hostname} is {d.connectionStatus.toUpperCase()}
                  </div>
                  <div className="mt-0.5 text-[#718096]">
                    {d.currentActivity || `${d.pendingUpdates} pending updates`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('devices')}
                className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#17324F]"
              >
                Inspect Device
              </button>
            </div>
          ))}

          {escalatedTickets.map((zd) => (
            <div
              key={zd.id}
              className="flex items-center justify-between gap-4 rounded-[12px] border border-[#F6C8CC] bg-white p-4"
            >
              <div className="text-xs">
                <div className="font-semibold text-[#17324F]">
                  {zd.externalTicketId} · {zd.subject}
                </div>
                <div className="mt-0.5 text-[#718096]">{zd.verificationResult}</div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('incidents')}
                className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#17324F]"
              >
                View Ticket
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Governance / RBAC / System Settings Views                          */
/* ------------------------------------------------------------------ */
export function GovernanceView({
  mode,
  actorRole,
  onActorRoleChange,
}: {
  mode: 'administrators' | 'roles' | 'system-settings';
  actorRole: OperatorRole;
  onActorRoleChange: (role: OperatorRole) => void;
}) {
  if (mode === 'administrators') {
    const operators = [
      {
        email: 'j.macaranas@mts.local',
        name: 'J. Macaranas',
        role: 'admin' as OperatorRole,
        scope: 'All Organizations',
        auth: 'Microsoft Entra ID / Local Dev',
      },
      {
        email: 'l.chen@mts.local',
        name: 'L. Chen',
        role: 'technician' as OperatorRole,
        scope: 'Northstar & Meridian',
        auth: 'Microsoft Entra ID / Local Dev',
      },
      {
        email: 'auditor.readonly@mts.local',
        name: 'Compliance Auditor',
        role: 'viewer' as OperatorRole,
        scope: 'Read-Only Compliance',
        auth: 'Microsoft Entra ID / Local Dev',
      },
    ];

    return (
      <section className="space-y-5">
        <PageHeader
          sectionLabel="Administration"
          title="Administrators & Operators"
          description="Role-assigned operators governing endpoint enrollment, automation dispatch, and Level 3/4 policy approvals."
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {operators.map((op) => (
            <div key={op.email} className="rounded-[12px] border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EAF3FC] text-[#123B68]">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#17324F]">{op.name}</div>
                    <div className="font-mono text-[11px] text-[#718096]">{op.email}</div>
                  </div>
                </div>
                <StatusBadge label={op.role} tone={op.role === 'admin' ? 'teal' : 'neutral'} />
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs">
                <span className="text-[#718096]">{op.scope}</span>
                <button
                  type="button"
                  onClick={() => onActorRoleChange(op.role)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    actorRole === op.role
                      ? 'bg-[#E6F5EC] text-[#168653]'
                      : 'bg-[#123B68] text-white'
                  }`}
                >
                  {actorRole === op.role ? 'Active Session' : 'Assume Session'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (mode === 'roles') {
    const matrix = [
      {
        capability: 'Inspect fleet inventory & audit logs',
        admin: 'Allowed',
        technician: 'Allowed',
        viewer: 'Allowed',
      },
      {
        capability: 'Dispatch Risk Level 1–2 single-device automation',
        admin: 'Auto-Authorized',
        technician: 'Auto-Authorized',
        viewer: 'Denied',
      },
      {
        capability: 'Dispatch Risk Level 3 bulk or Level 4 tasks',
        admin: 'Allowed (L4 gated)',
        technician: 'Queued for Approval',
        viewer: 'Denied',
      },
      {
        capability: 'Approve / Reject human-gated tasks & modules',
        admin: 'Allowed',
        technician: 'Denied',
        viewer: 'Denied',
      },
      {
        capability: 'Issue single-use endpoint enrollment tokens',
        admin: 'Allowed',
        technician: 'Allowed',
        viewer: 'Denied',
      },
      {
        capability: 'Approve signed repository packages',
        admin: 'Allowed',
        technician: 'Denied',
        viewer: 'Denied',
      },
    ];

    return (
      <section className="space-y-5">
        <PageHeader
          sectionLabel="Administration"
          title="Roles and Permissions"
          description="Enforced server-side by evaluateExecutionPolicy() and API RBAC guards."
        />
        <div className="overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
                <th className="px-4 py-3">Capability</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">Technician</th>
                <th className="px-4 py-3">Viewer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]/70">
              {matrix.map((row) => (
                <tr key={row.capability}>
                  <td className="px-4 py-3 font-medium text-[#17324F]">{row.capability}</td>
                  <td className="px-4 py-3 font-semibold text-[#168653]">{row.admin}</td>
                  <td className="px-4 py-3 font-medium text-[#123B68]">{row.technician}</td>
                  <td className="px-4 py-3 text-[#718096]">{row.viewer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      <PageHeader
        sectionLabel="Administration"
        title="System Settings & Security Boundaries"
        description="Runtime architecture boundaries, persistence posture, and Windows Agent protocol configuration."
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 text-xs">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-[#17324F]">
            <Shield className="h-4 w-4 text-[#168B8B]" aria-hidden="true" />
            <span>Execution Security Boundaries</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-[#718096]">
            <li>No arbitrary shell script execution accepted from Central Command UI or AI runtime.</li>
            <li>Single-use enrollment tokens stored strictly as SHA-256 hashes.</li>
            <li>All Risk Level 4 and bulk Risk Level 3 dispatches require explicit admin approval.</li>
          </ul>
        </div>
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 text-xs">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-[#17324F]">
            <Settings className="h-4 w-4 text-[#123B68]" aria-hidden="true" />
            <span>Workspace Persistence Posture</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-[#718096]">
            <li>Active local persistence: JSON development store (.data/mts-dev-store.json).</li>
            <li>Production target schema defined in infrastructure/database/migrations/0001_sprint1_foundation.sql.</li>
            <li>Zendesk & OpenCode integrations fail safe to local dev ledger / Gemini fallback when local daemons are offline.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
