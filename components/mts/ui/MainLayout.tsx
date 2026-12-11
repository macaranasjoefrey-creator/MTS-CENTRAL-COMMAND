'use client';

import type { ReactNode } from 'react';
import { useState } from 'react';
import { Terminal, X } from 'lucide-react';
import type {
  AutomationTask,
  EnrolledDevice,
  OperatorRole,
  Organization,
  ZendeskTicketRecord,
} from '@/lib/mts/types';
import { Sidebar, type SidebarCounts } from './Sidebar';
import { TopHeader } from './TopHeader';
import type { NavSectionId } from './navTypes';

interface MainLayoutProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  counts: SidebarCounts;
  organizations: Organization[];
  organizationId: string;
  onOrganizationChange: (orgId: string) => void;
  actorRole: OperatorRole;
  onActorRoleChange: (role: OperatorRole) => void;
  actorIdentity: string;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  pendingTasks: AutomationTask[];
  attentionDevices: EnrolledDevice[];
  escalatedTickets: ZendeskTicketRecord[];
  bannerNotice: { type: 'success' | 'error'; text: string } | null;
  onDismissBanner: () => void;
  children: ReactNode;
}

export function MainLayout({
  activeSection,
  onSelectSection,
  counts,
  organizations,
  organizationId,
  onOrganizationChange,
  actorRole,
  onActorRoleChange,
  actorIdentity,
  globalSearch,
  onGlobalSearchChange,
  pendingTasks,
  attentionDevices,
  escalatedTickets,
  bannerNotice,
  onDismissBanner,
  children,
}: MainLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const activeOrgName =
    organizations.find((o) => o.id === organizationId)?.name ?? 'MTS Workspace';

  return (
    <div className="min-h-screen bg-[#EEF3F8] text-[#17324F]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={onSelectSection}
        counts={counts}
        organizationName={activeOrgName}
        actorIdentity={actorIdentity}
        actorRole={actorRole}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-150 ${
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[235px]'
        }`}
      >
        <TopHeader
          activeSection={activeSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          globalSearch={globalSearch}
          onGlobalSearchChange={onGlobalSearchChange}
          organizations={organizations}
          organizationId={organizationId}
          onOrganizationChange={onOrganizationChange}
          actorRole={actorRole}
          onActorRoleChange={onActorRoleChange}
          actorIdentity={actorIdentity}
          pendingTasks={pendingTasks}
          attentionDevices={attentionDevices}
          escalatedTickets={escalatedTickets}
          onNavigate={onSelectSection}
        />

        <main className="flex-1 px-4 pb-20 pt-5 sm:px-6">
          <div className="mx-auto max-w-[1440px] space-y-5">
            {bannerNotice && (
              <div
                role="status"
                className={`flex items-center justify-between gap-4 rounded-[12px] border px-4 py-3 text-sm ${
                  bannerNotice.type === 'success'
                    ? 'border-[#C6E8D4] bg-[#E6F5EC] text-[#168653]'
                    : 'border-[#F6C8CC] bg-[#FCEBED] text-[#C63D46]'
                }`}
              >
                <span className="font-medium">{bannerNotice.text}</span>
                <button
                  type="button"
                  onClick={onDismissBanner}
                  aria-label="Dismiss notification banner"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-black/5"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {children}
          </div>
        </main>
      </div>

      {/* Bottom-right floating MTS Agent quick-launch pill matching screenshot */}
      {activeSection !== 'mts-agent' && (
        <button
          type="button"
          onClick={() => onSelectSection('mts-agent')}
          className="fixed bottom-5 right-5 z-20 inline-flex items-center gap-2 rounded-full bg-[#0B3B66] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-[#123B68]"
        >
          <Terminal className="h-3.5 w-3.5 text-[#7AE2DF]" aria-hidden="true" />
          <span>MTS Agent</span>
        </button>
      )}
    </div>
  );
}
