'use client';

import { useState } from 'react';
import { CheckCircle2, Play, Plus, Printer, ShieldCheck } from 'lucide-react';
import type {
  AutomationTask,
  EnrolledDevice,
  Facility,
  OperatorRole,
  PrinterProfile,
  TargetScope,
} from '@/lib/mts/types';
import { formatUtcDateTime } from '@/lib/utils';
import { ModalDialog } from '../ui/ModalDialog';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState } from '../ui/States';
import { StatusBadge } from '../ui/StatusBadge';

interface PrintersViewProps {
  organizationId: string;
  printers: PrinterProfile[];
  facilities: Facility[];
  devices: EnrolledDevice[];
  tasks: AutomationTask[];
  actorRole: OperatorRole;
  onCreatePrinter: (payload: {
    facilityId: string;
    name: string;
    model: string;
    driverName: string;
    driverVersion: string;
    portAddress: string;
    supportedOs: string;
  }) => Promise<boolean>;
  onDispatchPrinterTask: (payload: {
    moduleId: string;
    targetScope: TargetScope;
    targetId: string;
    parameters: Record<string, string>;
  }) => Promise<void>;
}

export function PrintersView({
  printers,
  facilities,
  devices,
  tasks,
  actorRole,
  onCreatePrinter,
  onDispatchPrinterTask,
}: PrintersViewProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [facilityId, setFacilityId] = useState(facilities[0]?.id ?? '');
  const [name, setName] = useState('');
  const [model, setModel] = useState('');
  const [driverName, setDriverName] = useState('HP Universal Printing PCL 6');
  const [driverVersion, setDriverVersion] = useState('7.2.0.25641');
  const [portAddress, setPortAddress] = useState('10.24.12.96');
  const [supportedOs, setSupportedOs] = useState('Windows 11 x64');
  const [saving, setSaving] = useState(false);

  const [deployTargetPrinter, setDeployTargetPrinter] = useState<PrinterProfile | null>(null);
  const [deployScope, setDeployScope] = useState<TargetScope>('device');
  const [deployTargetId, setDeployTargetId] = useState(devices[0]?.id ?? '');

  const facilityMap = new Map(facilities.map((f) => [f.id, f]));
  const printerTasks = tasks.filter(
    (t) =>
      t.moduleId.includes('printer') ||
      t.moduleId.includes('spooler')
  );

  const handleAddPrinter = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetFac = facilities.some((f) => f.id === facilityId)
      ? facilityId
      : facilities[0]?.id ?? '';
    if (!name.trim() || !model.trim() || !targetFac) return;
    setSaving(true);
    try {
      const ok = await onCreatePrinter({
        facilityId: targetFac,
        name: name.trim(),
        model: model.trim(),
        driverName: driverName.trim(),
        driverVersion: driverVersion.trim(),
        portAddress: portAddress.trim(),
        supportedOs: supportedOs.trim(),
      });
      if (ok) {
        setAddOpen(false);
        setName('');
        setModel('');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeploySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deployTargetPrinter || !deployTargetId) return;
    await onDispatchPrinterTask({
      moduleId: 'mod.printers.provision-driver',
      targetScope: deployScope,
      targetId: deployTargetId,
      parameters: {
        printerName: deployTargetPrinter.name,
        driverName: deployTargetPrinter.driverName,
        portAddress: deployTargetPrinter.portAddress,
      },
    });
    setDeployTargetPrinter(null);
  };

  return (
    <section className="space-y-6">
      <PageHeader
        sectionLabel="Automation Management"
        title="Printer Management & Provisioning"
        description="Standardized facility printer profiles, verified driver packages, TCP/IP queue provisioning, and Spooler verification."
        actions={
          <button
            type="button"
            disabled={actorRole === 'viewer'}
            onClick={() => setAddOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#123B68] px-3.5 text-xs font-semibold text-white hover:bg-[#0B315C] disabled:opacity-45"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Printer Profile</span>
          </button>
        }
      />

      {printers.length === 0 ? (
        <EmptyState
          icon={Printer}
          title="No printer profiles registered"
          description="Register a facility printer profile to provision signed drivers and queues via MTS Agent."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {printers.map((prt) => (
            <div
              key={prt.id}
              className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EAF3FC] text-[#123B68]">
                    <Printer className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#17324F]">{prt.name}</h3>
                    <div className="text-xs text-[#718096]">
                      {prt.model} · {facilityMap.get(prt.facilityId)?.name ?? prt.facilityId}
                    </div>
                  </div>
                </div>
                <StatusBadge label={prt.deploymentStatus} />
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                <div>
                  <dt className="text-[#718096]">Driver Package</dt>
                  <dd className="mt-0.5 font-semibold text-[#17324F]">
                    {prt.driverName} (v{prt.driverVersion})
                  </dd>
                </div>
                <div>
                  <dt className="text-[#718096]">TCP/IP Port</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#17324F]">
                    {prt.portAddress}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#718096]">Supported OS</dt>
                  <dd className="mt-0.5 text-[#17324F]">{prt.supportedOs}</dd>
                </div>
                <div>
                  <dt className="text-[#718096]">Deployed Endpoints</dt>
                  <dd className="mt-0.5 font-mono font-bold tabular-nums text-[#17324F]">
                    {prt.deployedEndpoints}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={actorRole === 'viewer' || devices.length === 0}
                  onClick={() => {
                    setDeployTargetPrinter(prt);
                    setDeployScope('device');
                    setDeployTargetId(devices[0]?.id ?? '');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#123B68] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B315C] disabled:opacity-45"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Deploy Printer</span>
                </button>

                <button
                  type="button"
                  disabled={actorRole === 'viewer' || devices.length === 0}
                  onClick={() =>
                    void onDispatchPrinterTask({
                      moduleId: 'mod.diagnostics.spooler',
                      targetScope: 'device',
                      targetId: devices[0]?.id ?? '',
                      parameters: { printerName: prt.name, portAddress: prt.portAddress },
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#17324F] hover:bg-[#F4F7FA] disabled:opacity-45"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#168B8B]" aria-hidden="true" />
                  <span>Verify Spooler</span>
                </button>

                <button
                  type="button"
                  disabled={actorRole === 'viewer' || devices.length === 0}
                  onClick={() =>
                    void onDispatchPrinterTask({
                      moduleId: 'mod.remediate.spooler-reset',
                      targetScope: 'device',
                      targetId: devices[0]?.id ?? '',
                      parameters: { printerName: prt.name, mode: 'test-install' },
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#718096] hover:text-[#17324F] disabled:opacity-45"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Test Queue Reset</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Printer Deployment History */}
      <div className="rounded-[12px] border border-[#E2E8F0] bg-white">
        <div className="border-b border-[#E2E8F0] px-5 py-3.5">
          <h2 className="font-display text-sm font-semibold text-[#17324F]">
            Recent Printer & Spooler Operations
          </h2>
        </div>
        {printerTasks.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-[#718096]">
            No printer provisioning or spooler tasks logged yet.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]/70">
            {printerTasks.map((t) => (
              <div
                key={t.id}
                className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="text-xs">
                  <div className="font-semibold text-[#17324F]">
                    {t.moduleName} · <span className="font-mono">{t.targetLabel}</span>
                  </div>
                  <div className="mt-0.5 text-[#718096]">
                    {t.id} · {formatUtcDateTime(t.createdAt)} · {t.policyReason}
                  </div>
                </div>
                <StatusBadge label={t.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Printer Modal */}
      <ModalDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Register Facility Printer Profile"
        subtitle="Bind a TCP/IP print queue to an approved Windows driver package."
      >
        <form onSubmit={handleAddPrinter} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="prt-fac" className="block font-semibold text-[#17324F]">
                Facility
              </label>
              <select
                id="prt-fac"
                value={facilityId || facilities[0]?.id || ''}
                onChange={(e) => setFacilityId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[#17324F]"
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="prt-name" className="block font-semibold text-[#17324F]">
                Queue Name
              </label>
              <input
                id="prt-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., SEA-LAB-ZEBRA-02"
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 font-mono text-[#17324F]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="prt-model" className="block font-semibold text-[#17324F]">
                Hardware Model
              </label>
              <input
                id="prt-model"
                type="text"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g., HP LaserJet Enterprise M507"
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 text-[#17324F]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="prt-ip" className="block font-semibold text-[#17324F]">
                TCP/IP Address
              </label>
              <input
                id="prt-ip"
                type="text"
                required
                value={portAddress}
                onChange={(e) => setPortAddress(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 font-mono text-[#17324F]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="prt-drv" className="block font-semibold text-[#17324F]">
                Driver Name
              </label>
              <input
                id="prt-drv"
                type="text"
                required
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 text-[#17324F]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="prt-ver" className="block font-semibold text-[#17324F]">
                Driver Version
              </label>
              <input
                id="prt-ver"
                type="text"
                required
                value={driverVersion}
                onChange={(e) => setDriverVersion(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 font-mono text-[#17324F]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="prt-os" className="block font-semibold text-[#17324F]">
              Supported OS
            </label>
            <input
              id="prt-os"
              type="text"
              required
              value={supportedOs}
              onChange={(e) => setSupportedOs(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 text-[#17324F]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 font-semibold text-[#17324F]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#123B68] px-4 py-2 font-semibold text-white hover:bg-[#0B315C]"
            >
              {saving ? 'Saving…' : 'Register Printer'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Deploy Printer Modal */}
      <ModalDialog
        open={Boolean(deployTargetPrinter)}
        onClose={() => setDeployTargetPrinter(null)}
        title={`Deploy ${deployTargetPrinter?.name ?? 'Printer'}`}
        subtitle="Dispatches mod.printers.provision-driver through the Policy Engine (Risk Level 3)."
      >
        <form onSubmit={handleDeploySubmit} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label htmlFor="deploy-target-dev" className="block font-semibold text-[#17324F]">
              Target Endpoint
            </label>
            <select
              id="deploy-target-dev"
              value={deployTargetId}
              onChange={(e) => setDeployTargetId(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#17324F]"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.hostname} ({d.ipAddress})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeployTargetPrinter(null)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 font-semibold text-[#17324F]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#123B68] px-4 py-2 font-semibold text-white hover:bg-[#0B315C]"
            >
              Submit to Policy Gate
            </button>
          </div>
        </form>
      </ModalDialog>
    </section>
  );
}
