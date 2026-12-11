'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import type { OperatorRole } from '@/lib/mts/types';
import { NAV_GROUPS, type NavSectionId } from './navTypes';

export interface SidebarCounts {
  approvals: number;
  notifications: number;
  incidents: number;
  offline: number;
  support: number;
  supportApprovals: number;
  supportEscalations: number;
}

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  counts: SidebarCounts;
  organizationName: string;
  actorIdentity: string;
  actorRole: OperatorRole;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  counts,
  organizationName,
  actorIdentity,
  actorRole,
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleNavigate = (section: NavSectionId) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const renderNavContent = (isDesktopCollapsed: boolean) => (
    <div className="flex h-full flex-col bg-[#F8FAFC] text-[#17324F]">
      {/* Brand Header matching screenshot */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E2E8F0] px-3.5">
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className="flex min-w-0 items-center gap-2.5 text-left focus:outline-none"
          title="MTS Central Command"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B3B66] font-display text-xs font-bold tracking-wider text-white">
            MTS
          </div>
          {!isDesktopCollapsed && (
            <div className="min-w-0">
              <div className="truncate font-display text-[13px] font-bold tracking-tight text-[#17324F]">
                MTS Central
              </div>
              <div className="truncate text-[11px] font-medium text-[#718096]">
                Admin desk · {organizationName.split(' ')[0]}
              </div>
            </div>
          )}
        </button>

        {/* Desktop collapse button */}
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={isDesktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#718096] hover:bg-[#E2E8F0]/70 hover:text-[#17324F] lg:flex"
        >
          {isDesktopCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#718096] hover:bg-[#E2E8F0]/60 lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Navigation Groups */}
      <nav
        aria-label="Central Command Navigation"
        className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
      >
        {NAV_GROUPS.map((group) => {
          const isGroupCollapsed = Boolean(collapsedGroups[group.id]);
          return (
            <div key={group.id}>
              {!isDesktopCollapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className="flex w-full items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[#718096] hover:text-[#17324F]"
                >
                  <span>{group.title}</span>
                  {isGroupCollapsed ? (
                    <ChevronRight className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              )}

              {(!isGroupCollapsed || isDesktopCollapsed) && (
                <ul className="mt-1 space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    const badgeCount = item.badgeKey ? counts[item.badgeKey] : 0;

                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleNavigate(item.id)}
                          aria-current={active ? 'page' : undefined}
                          title={isDesktopCollapsed ? item.label : undefined}
                          className={`flex w-full items-center ${
                            isDesktopCollapsed ? 'justify-center px-2' : 'justify-between px-2.5'
                          } rounded-[10px] py-2 text-left text-[13px] font-medium transition-colors ${
                            active
                              ? 'bg-[#0B3B66] text-white shadow-xs'
                              : 'text-[#17324F]/85 hover:bg-[#E8EFF6] hover:text-[#17324F]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                active
                                  ? 'text-white'
                                  : item.id === 'mts-agent'
                                    ? 'text-[#168B8B]'
                                    : 'text-[#718096]'
                              }`}
                              aria-hidden="true"
                            />
                            {!isDesktopCollapsed && (
                              <span className="truncate">{item.label}</span>
                            )}
                          </span>

                          {!isDesktopCollapsed && badgeCount > 0 && (
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : 'bg-[#E3EEF9] text-[#0B3B66]'
                              }`}
                            >
                              {badgeCount}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Status & Operator Bar matching screenshot footer */}
      <div className="shrink-0 border-t border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
        {isDesktopCollapsed ? (
          <div
            title={`${actorIdentity} (${actorRole})`}
            className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-[#E3F4F2] font-display text-xs font-bold text-[#168B8B]"
          >
            {actorIdentity.slice(0, 2).toUpperCase()}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[#17324F]">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#168653]" aria-hidden="true" />
              <span className="truncate">Policy Engine · Local Ledger</span>
            </div>
            <div className="flex items-center gap-2 border-t border-[#E2E8F0]/80 pt-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#E3F4F2] font-display text-[11px] font-bold text-[#168B8B]">
                {actorIdentity.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-[#17324F]">
                  {actorIdentity}
                </div>
                <div className="text-[10px] capitalize text-[#718096]">
                  Role: {actorRole}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Fixed Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#E2E8F0] bg-[#F8FAFC] transition-[width] duration-150 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block ${
          collapsed ? 'w-[72px]' : 'w-[235px]'
        }`}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#0B315C]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[260px] max-w-[85vw] border-r border-[#E2E8F0] bg-[#F8FAFC] shadow-xl">
            {renderNavContent(false)}
          </div>
        </div>
      )}
    </>
  );
}
