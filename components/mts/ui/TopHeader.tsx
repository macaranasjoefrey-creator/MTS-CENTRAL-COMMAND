'use client';

import { useState } from 'react';
import { Bell, Building2, ChevronDown, Menu, Search, Shield } from 'lucide-react';
import type {
  AutomationTask,
  EnrolledDevice,
  OperatorRole,
  Organization,
  ZendeskTicketRecord,
} from '@/lib/mts/types';
import { NotificationPanel } from './NotificationPanel';
import { NAV_TITLES, type NavSectionId } from './navTypes';

interface TopHeaderProps {
  activeSection: NavSectionId;
  onOpenMobileMenu: () => void;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  organizations: Organization[];
  organizationId: string;
  onOrganizationChange: (orgId: string) => void;
  actorRole: OperatorRole;
  onActorRoleChange: (role: OperatorRole) => void;
  actorIdentity: string;
  pendingTasks: AutomationTask[];
  attentionDevices: EnrolledDevice[];
  escalatedTickets: ZendeskTicketRecord[];
  onNavigate: (section: NavSectionId) => void;
}

export function TopHeader({
  activeSection,
  onOpenMobileMenu,
  globalSearch,
  onGlobalSearchChange,
  organizations,
  organizationId,
  onOrganizationChange,
  actorRole,
  onActorRoleChange,
  actorIdentity,
  pendingTasks,
  attentionDevices,
  escalatedTickets,
  onNavigate,
}: TopHeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const meta = NAV_TITLES[activeSection];
  const notificationCount =
    pendingTasks.length + attentionDevices.length + escalatedTickets.length;

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 sm:px-6">
      {/* Left: Mobile Trigger + Compact Group/Title + Soft Search Bar (matching screenshot) */}
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#17324F] hover:bg-[#F4F7FA] lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="min-w-0 shrink-0">
          <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#718096]">
            {meta.group}
          </div>
          <div className="truncate font-display text-sm font-bold tracking-tight text-[#17324F] sm:text-base">
            {meta.title}
          </div>
        </div>

        {/* Soft-filled top search input positioned right of section title as in screenshot */}
        <div className="relative hidden max-w-md flex-1 md:block">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#718096]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={globalSearch}
            onChange={(e) => onGlobalSearchChange(e.target.value)}
            placeholder="Search devices, tasks, modules, tickets…"
            aria-label="Global Central Command search"
            className="h-9 w-full rounded-lg border border-[#E2E8F0]/80 bg-[#F4F7FA] pl-9 pr-3 text-sm text-[#17324F] placeholder:text-[#718096] focus:border-[#0B3B66] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Right: Org Scope + Notification Bell + Operator Menu */}
      <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
        <div className="hidden items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 sm:flex">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-[#718096]" aria-hidden="true" />
          <select
            aria-label="Organization Tenant Scope"
            value={organizationId}
            onChange={(e) => onOrganizationChange(e.target.value)}
            className="h-9 bg-transparent pr-1 text-xs font-semibold text-[#17324F] focus:outline-none"
          >
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        </div>

        {/* Notification Bell with crisp pill counter */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setAccountOpen(false);
            }}
            aria-label={`Notifications (${notificationCount} active)`}
            aria-expanded={notifOpen}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg text-[#17324F] transition-colors hover:bg-[#F4F7FA]"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {notificationCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#168B8B] px-1 font-mono text-[10px] font-bold tabular-nums text-white">
                {notificationCount}
              </span>
            )}
          </button>

          <NotificationPanel
            open={notifOpen}
            onClose={() => setNotifOpen(false)}
            pendingTasks={pendingTasks}
            attentionDevices={attentionDevices}
            escalatedTickets={escalatedTickets}
            onNavigate={onNavigate}
          />
        </div>

        {/* Administrator / Operator Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setAccountOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-expanded={accountOpen}
            className="flex h-9 items-center gap-2 rounded-lg px-2 text-left transition-colors hover:bg-[#F4F7FA]"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E3EEF9] font-display text-[11px] font-bold text-[#0B3B66]">
              {actorIdentity.slice(0, 1).toUpperCase()}
            </div>
            <div className="hidden text-left sm:block">
              <div className="max-w-[110px] truncate text-xs font-semibold text-[#17324F]">
                {actorIdentity.split('@')[0]}
              </div>
              <div className="text-[10px] font-medium capitalize text-[#718096]">
                {actorRole}
              </div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-[#718096]" aria-hidden="true" />
          </button>

          {accountOpen && (
            <div
              role="menu"
              className="absolute right-0 top-12 z-40 w-[260px] rounded-[12px] border border-[#E2E8F0] bg-white p-3.5 shadow-xl"
            >
              <div className="border-b border-[#E2E8F0] pb-2.5">
                <div className="text-xs font-semibold text-[#17324F]">{actorIdentity}</div>
                <div className="mt-0.5 text-[11px] text-[#718096]">
                  RBAC Operator Session Context
                </div>
              </div>

              <div className="mt-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#718096]">
                  <Shield className="h-3 w-3" aria-hidden="true" />
                  <span>Operator Role</span>
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F4F7FA] p-1">
                  {(['admin', 'technician', 'viewer'] as const).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        onActorRoleChange(role);
                        setAccountOpen(false);
                      }}
                      className={`rounded-md py-1.5 text-xs font-medium capitalize transition-colors ${
                        actorRole === role
                          ? 'bg-[#0B3B66] text-white'
                          : 'text-[#17324F] hover:bg-white'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 space-y-1.5 sm:hidden">
                <label
                  htmlFor="mobile-org-select"
                  className="block text-[11px] font-semibold text-[#718096]"
                >
                  Organization
                </label>
                <select
                  id="mobile-org-select"
                  value={organizationId}
                  onChange={(e) => {
                    onOrganizationChange(e.target.value);
                    setAccountOpen(false);
                  }}
                  className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#17324F]"
                >
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
