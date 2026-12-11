'use client';

import { useMemo, useState } from 'react';
import {
  Activity,
  ChevronRight,
  HardDrive,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
} from 'lucide-react';
import type {
  AutomationModule,
  EnrolledDevice,
  Facility,
  OperatorRole,
} from '@/lib/mts/types';
import { formatUtcTime } from '@/lib/utils';

interface FleetPanelProps {
  devices: EnrolledDevice[];
  facilities: Facility[];
  modules: AutomationModule[];
  actorRole: OperatorRole;
  isLoading: boolean;
  onRefresh: () => Promise<void>;
  onSendHeartbeat: (deviceId: string) => Promise<void>;
  onQuickInventory: (deviceId: string) => Promise<void>;
  onOpenDiagnose: (deviceId: string) => void;
}

export function FleetPanel({
  devices,
  facilities,
  actorRole,
  isLoading,
  onRefresh,
  onSendHeartbeat,
  onQuickInventory,
  onOpenDiagnose,
}: FleetPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'degraded' | 'offline'>('all');
  const [facilityFilter, setFacilityFilter] = useState<string>('all');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(
    devices[0]?.id ?? null
  );
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);

  const facilityMap = useMemo(() => {
    const map = new Map<string, Facility>();
    facilities.forEach((f) => map.set(f.id, f));
    return map;
  }, [facilities]);

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return devices.filter((device) => {
      if (statusFilter !== 'all' && device.connectionStatus !== statusFilter) return false;
      if (facilityFilter !== 'all' && device.facilityId !== facilityFilter) return false;
      if (q) {
        const hay =
          `${device.hostname} ${device.ipAddress} ${device.osVersion} ${device.hardwareFingerprint}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [devices, statusFilter, facilityFilter, searchQuery]);

  const selectedDevice = useMemo(() => {
    return (
      filteredDevices.find((d) => d.id === selectedDeviceId) ??
      filteredDevices[0] ??
      null
    );
  }, [filteredDevices, selectedDeviceId]);

  const handleHeartbeat = async (deviceId: string) => {
    setBusyDeviceId(deviceId);
    try {
      await onSendHeartbeat(deviceId);
    } finally {
      setBusyDeviceId(null);
    }
  };

  const handleQuickInventory = async (deviceId: string) => {
    setBusyDeviceId(deviceId);
    try {
      await onQuickInventory(deviceId);
    } finally {
      setBusyDeviceId(null);
    }
  };

  const formatTimestamp = (iso: string) => formatUtcTime(iso, true);

  return (
    <section aria-labelledby="fleet-heading" className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 id="fleet-heading" className="font-display text-xl font-semibold text-slate-900">
            Enrolled Windows Endpoints
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Monitor device connectivity, facility boundaries, disk headroom, and agent telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search hostname, IP, TPM…"
              aria-label="Search enrolled endpoints"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <select
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            aria-label="Filter by facility"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="all">All facilities</option>
            {facilities.map((fac) => (
              <option key={fac.id} value={fac.id}>
                {fac.name}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Filter by connection status"
            className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            {(['all', 'online', 'degraded', 'offline'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`min-h-[32px] whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={isLoading}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {filteredDevices.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <Server className="h-8 w-8 text-slate-400" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  No matching endpoints
                </h3>
                <p className="mt-1 max-w-md text-sm text-slate-600">
                  Adjust your facility or status filters, or enroll a new workstation from the Enrollment tab.
                </p>
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                        <th className="px-4 py-3">Endpoint</th>
                        <th className="px-4 py-3">Facility</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Disk Free</th>
                        <th className="px-4 py-3 text-right">Printers</th>
                        <th className="px-4 py-3 text-right">Heartbeat</th>
                        <th className="px-4 py-3 text-right">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredDevices.map((device) => {
                        const facility = facilityMap.get(device.facilityId);
                        const isSelected = selectedDevice?.id === device.id;
                        const statusColor =
                          device.connectionStatus === 'online'
                            ? 'text-emerald-700'
                            : device.connectionStatus === 'degraded'
                              ? 'text-amber-700'
                              : 'text-red-700';

                        return (
                          <tr
                            key={device.id}
                            onClick={() => setSelectedDeviceId(device.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <td className="px-4 py-3">
                              <div className="font-medium text-slate-900">{device.hostname}</div>
                              <div className="mt-0.5 text-xs text-slate-500">
                                {device.osVersion} <span aria-hidden="true">·</span>{' '}
                                <span className="font-mono tabular-nums">{device.ipAddress}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              <div>{facility?.name ?? device.facilityId}</div>
                              <div className="mt-0.5 font-mono text-xs text-slate-500">
                                {facility?.code ?? 'UNASSIGNED'}
                              </div>
                            </td>
                            <td className={`px-4 py-3 text-xs font-semibold capitalize ${statusColor}`}>
                              {device.connectionStatus}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                              {device.diskFreeGb} GB
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                              {device.printersDetected}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500">
                              {formatTimestamp(device.lastHeartbeatAt)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedDeviceId(device.id);
                                }}
                                aria-label={`Inspect ${device.hostname}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              >
                                <ChevronRight className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile-native card list */}
                <div className="divide-y divide-slate-200 md:hidden">
                  {filteredDevices.map((device) => {
                    const facility = facilityMap.get(device.facilityId);
                    const isSelected = selectedDevice?.id === device.id;
                    const statusColor =
                      device.connectionStatus === 'online'
                        ? 'text-emerald-700'
                        : device.connectionStatus === 'degraded'
                          ? 'text-amber-700'
                          : 'text-red-700';

                    return (
                      <button
                        key={device.id}
                        type="button"
                        onClick={() => setSelectedDeviceId(device.id)}
                        className={`flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors ${
                          isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-semibold text-slate-900">
                              {device.hostname}
                            </span>
                            <span className={`text-xs font-semibold capitalize ${statusColor}`}>
                              {device.connectionStatus}
                            </span>
                          </div>
                          <div className="mt-1 truncate text-xs text-slate-600">
                            {facility?.name ?? device.facilityId} <span aria-hidden="true">·</span>{' '}
                            <span className="font-mono tabular-nums">{device.diskFreeGb} GB free</span>
                          </div>
                        </div>
                        <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Endpoint Inspector */}
        <div className="xl:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            {selectedDevice ? (
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-4">
                  <div className="text-xs font-medium text-slate-500">
                    Endpoint Identity · {facilityMap.get(selectedDevice.facilityId)?.code ?? 'FAC'}
                  </div>
                  <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">
                    {selectedDevice.hostname}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">{selectedDevice.osVersion}</p>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Hardware ID</dt>
                    <dd className="mt-0.5 truncate font-mono text-xs text-slate-900">
                      {selectedDevice.hardwareFingerprint}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Agent Version</dt>
                    <dd className="mt-0.5 font-mono text-xs tabular-nums text-slate-900">
                      {selectedDevice.agentVersion}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Processor</dt>
                    <dd className="mt-0.5 truncate text-xs font-medium text-slate-900">
                      {selectedDevice.cpuModel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Memory / Free Disk</dt>
                    <dd className="mt-0.5 font-mono text-xs tabular-nums text-slate-900">
                      {selectedDevice.memoryGb} GB / {selectedDevice.diskFreeGb} GB
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Pending Updates</dt>
                    <dd className="mt-0.5 font-mono text-xs tabular-nums text-slate-900">
                      {selectedDevice.pendingUpdates}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Last Heartbeat</dt>
                    <dd className="mt-0.5 font-mono text-xs tabular-nums text-slate-900">
                      {formatTimestamp(selectedDevice.lastHeartbeatAt)}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={busyDeviceId === selectedDevice.id}
                    onClick={() => void handleHeartbeat(selectedDevice.id)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60"
                  >
                    <Activity className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    <span>Verify Agent Heartbeat</span>
                  </button>

                  <button
                    type="button"
                    disabled={actorRole === 'viewer' || busyDeviceId === selectedDevice.id}
                    onClick={() => void handleQuickInventory(selectedDevice.id)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <HardDrive className="h-4 w-4" aria-hidden="true" />
                    <span>Run Level 1 Inventory Scan</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenDiagnose(selectedDevice.id)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50/60 px-4 py-2 text-sm font-medium text-blue-800 transition-colors hover:bg-blue-50"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Open Intelligent Diagnostics</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-sm text-slate-500">
                Select an endpoint from the fleet list to inspect hardware and agent telemetry.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
