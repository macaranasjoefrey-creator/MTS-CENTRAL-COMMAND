'use client';

import { AlertTriangle, CheckSquare, MonitorOff, ShieldAlert, X } from 'lucide-react';
import type { AutomationTask, EnrolledDevice, ZendeskTicketRecord } from '@/lib/mts/types';
import { formatUtcTime } from '@/lib/utils';
import type { NavSectionId } from './navTypes';

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
  pendingTasks: AutomationTask[];
  attentionDevices: EnrolledDevice[];
  escalatedTickets: ZendeskTicketRecord[];
  onNavigate: (section: NavSectionId) => void;
}

export function NotificationPanel({
  open,
  onClose,
  pendingTasks,
  attentionDevices,
  escalatedTickets,
  onNavigate,
}: NotificationPanelProps) {
  if (!open) return null;

  const totalCount =
    pendingTasks.length + attentionDevices.length + escalatedTickets.length;

  return (
    <div
      role="dialog"
      aria-label="Operational notifications"
      className="absolute right-0 top-12 z-40 w-[340px] max-w-[92vw] overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-white shadow-xl"
    >
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#17324F]">
            Actionable Notifications
          </h3>
          <p className="text-[11px] text-[#718096]">
            {totalCount} item{totalCount === 1 ? '' : 's'} requiring review
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notifications"
          className="flex h-7 w-7 items-center justify-center rounded-md text-[#718096] hover:bg-[#F4F7FA] hover:text-[#17324F]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[380px] divide-y divide-[#E2E8F0]/70 overflow-y-auto">
        {totalCount === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-[#718096]">
            All endpoints, approvals, and correlated incidents are clear.
          </div>
        ) : (
          <>
            {pendingTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => {
                  onNavigate('approvals');
                  onClose();
                }}
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[#F8FAFC]"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF5D8] text-[#C18A16]">
                  <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#17324F]">
                    Approval Required · Level {task.riskLevel}
                  </div>
                  <div className="truncate text-xs text-[#718096]">
                    {task.moduleName} ({task.targetLabel})
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#718096]">
                    {formatUtcTime(task.createdAt, true)}
                  </div>
                </div>
              </button>
            ))}

            {attentionDevices.map((dev) => (
              <button
                key={dev.id}
                type="button"
                onClick={() => {
                  onNavigate('devices');
                  onClose();
                }}
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[#F8FAFC]"
              >
                <div
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    dev.connectionStatus === 'offline'
                      ? 'bg-[#FCEBED] text-[#C63D46]'
                      : 'bg-[#FFF5D8] text-[#C18A16]'
                  }`}
                >
                  {dev.connectionStatus === 'offline' ? (
                    <MonitorOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#17324F]">
                    {dev.hostname} · {dev.connectionStatus.toUpperCase()}
                  </div>
                  <div className="truncate text-xs text-[#718096]">
                    {dev.currentActivity || 'Requires administrator inspection'}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#718096]">
                    Last heartbeat {formatUtcTime(dev.lastHeartbeatAt, true)}
                  </div>
                </div>
              </button>
            ))}

            {escalatedTickets.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                onClick={() => {
                  onNavigate('incidents');
                  onClose();
                }}
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[#F8FAFC]"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FCEBED] text-[#C63D46]">
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#17324F]">
                    {ticket.externalTicketId} · {ticket.status.replace('_', ' ').toUpperCase()}
                  </div>
                  <div className="truncate text-xs text-[#718096]">{ticket.subject}</div>
                </div>
              </button>
            ))}
          </>
        )}
      </div>

      <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-right">
        <button
          type="button"
          onClick={() => {
            onNavigate('notifications');
            onClose();
          }}
          className="text-xs font-semibold text-[#123B68] hover:text-[#168B8B]"
        >
          View full notification center →
        </button>
      </div>
    </div>
  );
}
