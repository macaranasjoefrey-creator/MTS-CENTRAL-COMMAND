'use client';

import type { AuditLogEntry, ZendeskTicketRecord } from '@/lib/mts/types';
import { formatUtcDateTime } from '@/lib/utils';

interface AuditPanelProps {
  auditLogs: AuditLogEntry[];
  zendeskTickets: ZendeskTicketRecord[];
}

export function AuditPanel({ auditLogs, zendeskTickets }: AuditPanelProps) {
  return (
    <section aria-labelledby="audit-heading" className="space-y-8">
      {/* Correlated Zendesk Incidents (Verification Engine -> Central Command -> Zendesk) */}
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Correlated Zendesk Incidents
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Idempotent incident reporting updated from Verification Engine outcomes and human escalation gates.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {zendeskTickets.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No Zendesk tickets correlated for this organization yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                    <th className="px-4 py-3">Ticket</th>
                    <th className="px-4 py-3">Subject & Correlation</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Verification Result</th>
                    <th className="px-4 py-3">Sync Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {zendeskTickets.map((ticket) => {
                    const statusColor =
                      ticket.status === 'solved'
                        ? 'text-emerald-700'
                        : ticket.status === 'pending_human'
                          ? 'text-amber-700'
                          : 'text-red-700';

                    return (
                      <tr key={ticket.id} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold tabular-nums text-slate-900">
                          {ticket.externalTicketId}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{ticket.subject}</div>
                          <div className="mt-0.5 font-mono text-xs text-slate-500">
                            {ticket.correlationKey}
                          </div>
                        </td>
                        <td className={`whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase ${statusColor}`}>
                          {ticket.status.replace('_', ' ')}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {ticket.verificationResult}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">
                          {ticket.syncMode}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Audit Ledger */}
      <div className="space-y-4">
        <div>
          <h2 id="audit-heading" className="font-display text-xl font-semibold text-slate-900">
            Administrative & Execution Audit Log
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Immutable organization-scoped ledger of enrollment handshakes, policy evaluations, approvals, and Zendesk sync events.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {auditLogs.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No audit events recorded for this organization yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Outcome</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((entry) => {
                    const outcomeColor =
                      entry.outcome === 'allowed' || entry.outcome === 'completed'
                        ? 'text-emerald-700'
                        : entry.outcome === 'pending'
                          ? 'text-amber-700'
                          : 'text-red-700';

                    return (
                      <tr key={entry.id} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-slate-500">
                          {formatUtcDateTime(entry.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="font-medium text-slate-900">{entry.actor}</div>
                          <div className="text-xs text-slate-500">{entry.actorRole}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-800">
                          {entry.action}
                        </td>
                        <td className={`whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase ${outcomeColor}`}>
                          {entry.outcome}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">{entry.detail}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
