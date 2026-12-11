'use client';

import { useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  Grid,
  HardDrive,
  List,
  MapPin,
  Plus,
  RefreshCw,
  Server,
} from 'lucide-react';
import type {
  ConnectionStatus,
  DeviceGroup,
  EnrolledDevice,
  Facility,
  OperatorRole,
  Organization,
} from '@/lib/mts/types';
import { formatUtcDateTime, formatUtcTime } from '@/lib/utils';
import { DataTable, type DataColumn } from '../ui/DataTable';
import { DeviceCard } from '../ui/DomainCards';
import { ModalDialog } from '../ui/ModalDialog';
import { PageHeader } from '../ui/PageHeader';
import { FilterBar, SearchBar } from '../ui/SearchAndFilter';
import { EmptyState } from '../ui/States';
import { StatusBadge } from '../ui/StatusBadge';

export type DeviceSubMode =
  | 'devices'
  | 'device-groups'
  | 'organizations'
  | 'facilities'
  | 'device-inventory';

interface DevicesViewProps {
  mode: DeviceSubMode;
  organizations: Organization[];
  organizationId: string;
  onSelectOrganization: (orgId: string) => void;
  facilities: Facility[];
  groups: DeviceGroup[];
  devices: EnrolledDevice[];
  actorRole: OperatorRole;
  globalSearch: string;
  isLoading: boolean;
  onRefresh: () => Promise<void>;
  onInspectDevice: (device: EnrolledDevice) => void;
  onRunDiagnostics: (deviceId: string) => void;
  onOpenEnrollment: () => void;
  onCreateGroup: (payload: {
    facilityId: string;
    name: string;
    description: string;
    deviceIds: string[];
  }) => Promise<boolean>;
}

export function DevicesView({
  mode,
  organizations,
  organizationId,
  onSelectOrganization,
  facilities,
  groups,
  devices,
  actorRole,
  globalSearch,
  isLoading,
  onRefresh,
  onInspectDevice,
  onRunDiagnostics,
  onOpenEnrollment,
  onCreateGroup,
}: DevicesViewProps) {
  const [viewLayout, setViewLayout] = useState<'list' | 'grid'>('list');
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ConnectionStatus>('all');
  const [facilityFilter, setFacilityFilter] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [versionFilter, setVersionFilter] = useState<string>('all');

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [groupFacilityId, setGroupFacilityId] = useState(facilities[0]?.id ?? '');
  const [groupDeviceIds, setGroupDeviceIds] = useState<string[]>([]);
  const [savingGroup, setSavingGroup] = useState(false);

  const facilityMap = useMemo(
    () => new Map(facilities.map((f) => [f.id, f])),
    [facilities]
  );

  const agentVersions = useMemo(
    () => Array.from(new Set(devices.map((d) => d.agentVersion))),
    [devices]
  );

  const combinedSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredDevices = useMemo(() => {
    const selectedGroup = groupFilter !== 'all' ? groups.find((g) => g.id === groupFilter) : null;
    return devices.filter((d) => {
      if (statusFilter !== 'all' && d.connectionStatus !== statusFilter) return false;
      if (facilityFilter !== 'all' && d.facilityId !== facilityFilter) return false;
      if (versionFilter !== 'all' && d.agentVersion !== versionFilter) return false;
      if (selectedGroup && !selectedGroup.deviceIds.includes(d.id)) return false;
      if (combinedSearch) {
        const hay =
          `${d.hostname} ${d.ipAddress} ${d.osVersion} ${d.hardwareFingerprint} ${d.cpuModel}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [devices, statusFilter, facilityFilter, versionFilter, groupFilter, groups, combinedSearch]);

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetFac = facilities.some((f) => f.id === groupFacilityId)
      ? groupFacilityId
      : facilities[0]?.id ?? '';
    if (!groupName.trim() || !targetFac) return;
    setSavingGroup(true);
    try {
      const ok = await onCreateGroup({
        facilityId: targetFac,
        name: groupName.trim(),
        description: groupDescription.trim(),
        deviceIds: groupDeviceIds,
      });
      if (ok) {
        setGroupModalOpen(false);
        setGroupName('');
        setGroupDescription('');
        setGroupDeviceIds([]);
      }
    } finally {
      setSavingGroup(false);
    }
  };

  if (mode === 'organizations') {
    return (
      <section className="space-y-6">
        <PageHeader
          sectionLabel="Device Management"
          title="Organizations"
          description="Multi-tenant isolation boundaries governing endpoint enrollment tokens, device groups, and audit logs."
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {organizations.map((org) => {
            const active = org.id === organizationId;
            return (
              <div
                key={org.id}
                className={`rounded-[12px] border bg-white p-5 ${
                  active ? 'border-[#123B68] ring-1 ring-[#123B68]/20' : 'border-[#E2E8F0]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF3FC] text-[#123B68]">
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-[#17324F]">
                        {org.name}
                      </h3>
                      <div className="font-mono text-xs text-[#718096]">
                        {org.id} · slug: {org.slug}
                      </div>
                    </div>
                  </div>
                  <StatusBadge label={active ? 'Active Scope' : 'Available'} tone={active ? 'teal' : 'neutral'} />
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                  <span className="text-xs text-[#718096]">
                    Strict tenant boundary enforced in API & Policy Engine
                  </span>
                  {!active && (
                    <button
                      type="button"
                      onClick={() => onSelectOrganization(org.id)}
                      className="rounded-lg bg-[#123B68] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B315C]"
                    >
                      Switch Scope
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (mode === 'facilities') {
    return (
      <section className="space-y-6">
        <PageHeader
          sectionLabel="Device Management"
          title="Facilities"
          description="Physical sites and branch clinics bound to single-use enrollment tokens and facility-scoped automation."
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {facilities.map((fac) => {
            const facDevices = devices.filter((d) => d.facilityId === fac.id);
            const facGroups = groups.filter((g) => g.facilityId === fac.id);
            return (
              <div
                key={fac.id}
                className="rounded-[12px] border border-[#E2E8F0] bg-white p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E3F4F2] text-[#168B8B]">
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#17324F]">
                        {fac.name}
                      </h3>
                      <div className="font-mono text-xs text-[#718096]">{fac.code}</div>
                    </div>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#E2E8F0] pt-3 text-center text-xs">
                  <div>
                    <div className="text-[#718096]">Devices</div>
                    <div className="mt-0.5 font-mono font-bold tabular-nums text-[#17324F]">
                      {facDevices.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#718096]">Groups</div>
                    <div className="mt-0.5 font-mono font-bold tabular-nums text-[#17324F]">
                      {facGroups.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#718096]">Timezone</div>
                    <div className="mt-0.5 truncate font-mono text-[11px] font-semibold text-[#17324F]">
                      {fac.timezone.split('/')[1] ?? fac.timezone}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (mode === 'device-groups') {
    return (
      <section className="space-y-6">
        <PageHeader
          sectionLabel="Device Management"
          title="Device Groups"
          description="Logical workstation cohorts used for scoped Risk Level 1–4 policy evaluation and bulk automation dispatch."
          actions={
            <button
              type="button"
              disabled={actorRole === 'viewer'}
              onClick={() => setGroupModalOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#123B68] px-3.5 text-xs font-semibold text-white hover:bg-[#0B315C] disabled:opacity-45"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Device Group</span>
            </button>
          }
        />

        {groups.length === 0 ? (
          <EmptyState
            title="No device groups defined"
            description="Create a device group to dispatch scoped automation modules across multiple endpoints."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {groups.map((grp) => {
              const fac = facilityMap.get(grp.facilityId);
              const members = devices.filter((d) => grp.deviceIds.includes(d.id));
              return (
                <div
                  key={grp.id}
                  className="rounded-[12px] border border-[#E2E8F0] bg-white p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#17324F]">
                        {grp.name}
                      </h3>
                      <div className="mt-0.5 font-mono text-xs text-[#718096]">
                        {grp.id} · {fac?.name ?? grp.facilityId}
                      </div>
                    </div>
                    <span className="rounded bg-[#EAF3FC] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#123B68]">
                      {members.length} endpoints
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs text-[#718096]">
                    {grp.description || 'Managed Windows device cohort.'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {members.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onInspectDevice(m)}
                        className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 font-mono text-[11px] font-medium text-[#17324F] hover:border-[#123B68]"
                      >
                        {m.hostname}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <ModalDialog
          open={groupModalOpen}
          onClose={() => setGroupModalOpen(false)}
          title="Create Device Group"
          subtitle="Group enrolled endpoints inside a single organization facility."
        >
          <form onSubmit={handleSaveGroup} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="grp-name" className="block text-xs font-semibold text-[#17324F]">
                Group Name
              </label>
              <input
                id="grp-name"
                type="text"
                required
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g., Lab Print Stations"
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#17324F] focus:border-[#123B68] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="grp-fac" className="block text-xs font-semibold text-[#17324F]">
                Facility
              </label>
              <select
                id="grp-fac"
                value={groupFacilityId || facilities[0]?.id || ''}
                onChange={(e) => setGroupFacilityId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#17324F]"
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="grp-desc" className="block text-xs font-semibold text-[#17324F]">
                Description
              </label>
              <input
                id="grp-desc"
                type="text"
                value={groupDescription}
                onChange={(e) => setGroupDescription(e.target.value)}
                placeholder="Scope and maintenance notes"
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#17324F]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#17324F]">
                Assign Endpoints
              </span>
              <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-[#E2E8F0] p-2.5">
                {devices.map((d) => {
                  const checked = groupDeviceIds.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className="flex cursor-pointer items-center gap-2 text-xs text-[#17324F]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setGroupDeviceIds((prev) =>
                            checked ? prev.filter((id) => id !== d.id) : [...prev, d.id]
                          )
                        }
                      />
                      <span className="font-mono font-semibold">{d.hostname}</span>
                      <span className="text-[#718096]">({d.ipAddress})</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGroupModalOpen(false)}
                className="min-h-[38px] rounded-lg border border-[#E2E8F0] px-4 text-xs font-semibold text-[#17324F]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingGroup}
                className="min-h-[38px] rounded-lg bg-[#123B68] px-4 text-xs font-semibold text-white hover:bg-[#0B315C] disabled:opacity-50"
              >
                {savingGroup ? 'Creating…' : 'Create Group'}
              </button>
            </div>
          </form>
        </ModalDialog>
      </section>
    );
  }

  const columns: DataColumn<EnrolledDevice>[] =
    mode === 'device-inventory'
      ? [
          {
            key: 'hostname',
            header: 'Workstation',
            render: (d) => (
              <div>
                <div className="font-semibold text-[#17324F]">{d.hostname}</div>
                <div className="font-mono text-[11px] text-[#718096]">{d.hardwareFingerprint}</div>
              </div>
            ),
          },
          {
            key: 'cpu',
            header: 'Processor',
            render: (d) => <span className="text-xs text-[#17324F]">{d.cpuModel}</span>,
          },
          {
            key: 'memory',
            header: 'RAM',
            align: 'right',
            render: (d) => (
              <span className="font-mono text-xs tabular-nums text-[#17324F]">{d.memoryGb} GB</span>
            ),
          },
          {
            key: 'disk',
            header: 'Disk Free',
            align: 'right',
            render: (d) => (
              <span className="font-mono text-xs tabular-nums text-[#17324F]">{d.diskFreeGb} GB</span>
            ),
          },
          {
            key: 'updates',
            header: 'Pending Updates',
            align: 'right',
            render: (d) => (
              <span className="font-mono text-xs tabular-nums text-[#17324F]">{d.pendingUpdates}</span>
            ),
          },
          {
            key: 'enrolled',
            header: 'Enrolled At',
            align: 'right',
            render: (d) => (
              <span className="font-mono text-xs tabular-nums text-[#718096]">
                {formatUtcDateTime(d.enrolledAt)}
              </span>
            ),
          },
        ]
      : [
          {
            key: 'device',
            header: 'Device Name',
            render: (d) => (
              <div>
                <div className="font-semibold text-[#17324F]">{d.hostname}</div>
                <div className="font-mono text-[11px] text-[#718096]">{d.ipAddress}</div>
              </div>
            ),
          },
          {
            key: 'facility',
            header: 'Facility',
            render: (d) => (
              <div>
                <div className="text-xs font-medium text-[#17324F]">
                  {facilityMap.get(d.facilityId)?.name ?? d.facilityId}
                </div>
                <div className="font-mono text-[11px] text-[#718096]">
                  {facilityMap.get(d.facilityId)?.code ?? ''}
                </div>
              </div>
            ),
          },
          {
            key: 'os',
            header: 'OS / Agent Version',
            render: (d) => (
              <div>
                <div className="text-xs text-[#17324F]">{d.osVersion}</div>
                <div className="font-mono text-[11px] text-[#718096]">v{d.agentVersion}</div>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (d) => <StatusBadge label={d.connectionStatus} />,
          },
          {
            key: 'heartbeat',
            header: 'Last Heartbeat',
            align: 'right',
            render: (d) => (
              <span className="font-mono text-xs tabular-nums text-[#718096]">
                {formatUtcTime(d.lastHeartbeatAt, true)}
              </span>
            ),
          },
          {
            key: 'activity',
            header: 'Actions',
            align: 'right',
            render: (d) => (
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectDevice(d);
                  }}
                  className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#17324F] hover:bg-[#F4F7FA]"
                >
                  Inspect
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRunDiagnostics(d.id);
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-[#E3F4F2] px-2.5 py-1 text-xs font-semibold text-[#168B8B] hover:bg-[#d2ece9]"
                >
                  <Activity className="h-3 w-3" aria-hidden="true" />
                  <span>Diagnose</span>
                </button>
              </div>
            ),
          },
        ];

  return (
    <section className="space-y-5">
      <PageHeader
        sectionLabel="Device Management"
        title={mode === 'device-inventory' ? 'Device Hardware Inventory' : 'Managed Windows Devices'}
        description={
          mode === 'device-inventory'
            ? 'TPM hardware identity, CPU, memory headroom, free disk capacity, and Windows Update compliance.'
            : 'Inspect enrolled Windows endpoints, connectivity state, facility assignment, and trigger diagnostics.'
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={isLoading}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#17324F] hover:bg-[#F8FAFC]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onOpenEnrollment}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#123B68] px-3.5 text-xs font-semibold text-white hover:bg-[#0B315C]"
            >
              <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Enroll Device</span>
            </button>
          </>
        }
      />

      {mode === 'devices' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All endpoints' },
                { id: 'online', label: 'Online' },
                { id: 'degraded', label: 'Degraded' },
                { id: 'offline', label: 'Offline' },
                { id: 'maintenance', label: 'Maintenance' },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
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
              aria-label="Grid view"
              className={`flex h-7 w-8 items-center justify-center rounded-md transition-colors ${
                viewLayout === 'grid'
                  ? 'bg-[#0B3B66] text-white'
                  : 'text-[#718096] hover:text-[#17324F]'
              }`}
            >
              <Grid className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewLayout('list')}
              aria-label="List view"
              className={`flex h-7 w-8 items-center justify-center rounded-md transition-colors ${
                viewLayout === 'list'
                  ? 'bg-[#0B3B66] text-white'
                  : 'text-[#718096] hover:text-[#17324F]'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <FilterBar>
        <SearchBar
          value={localSearch}
          onChange={setLocalSearch}
          placeholder="Filter hostname, IP, OS, TPM…"
          className="w-full sm:w-[220px]"
        />

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ConnectionStatus)}
          className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#17324F]"
        >
          <option value="all">All Statuses</option>
          <option value="online">Online</option>
          <option value="degraded">Degraded</option>
          <option value="offline">Offline</option>
          <option value="maintenance">Maintenance</option>
        </select>

        <select
          aria-label="Filter by facility"
          value={facilityFilter}
          onChange={(e) => setFacilityFilter(e.target.value)}
          className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#17324F]"
        >
          <option value="all">All Facilities</option>
          {facilities.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by device group"
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#17324F]"
        >
          <option value="all">All Groups</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by agent version"
          value={versionFilter}
          onChange={(e) => setVersionFilter(e.target.value)}
          className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#17324F]"
        >
          <option value="all">All Agent Versions</option>
          {agentVersions.map((ver) => (
            <option key={ver} value={ver}>
              v{ver}
            </option>
          ))}
        </select>
      </FilterBar>

      {filteredDevices.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No matching endpoints"
          description="Adjust your search or filter criteria, or enroll a new workstation via single-use token."
          action={
            <button
              type="button"
              onClick={onOpenEnrollment}
              className="rounded-lg bg-[#123B68] px-4 py-2 text-xs font-semibold text-white"
            >
              Enroll Endpoint
            </button>
          }
        />
      ) : mode === 'devices' && viewLayout === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredDevices.map((d) => {
            const grp = groups.find((g) => g.deviceIds.includes(d.id));
            return (
              <DeviceCard
                key={d.id}
                device={d}
                facility={facilityMap.get(d.facilityId)}
                groupName={grp?.name}
                onInspect={onInspectDevice}
                onRunDiagnostics={onRunDiagnostics}
              />
            );
          })}
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={filteredDevices}
          rowKey={(d) => d.id}
          onRowClick={onInspectDevice}
        />
      )}
    </section>
  );
}
