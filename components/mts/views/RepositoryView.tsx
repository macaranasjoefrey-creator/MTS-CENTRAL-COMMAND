'use client';

import { useMemo, useState } from 'react';
import { Check, Cpu, Package, Plus, ShieldAlert, XCircle } from 'lucide-react';
import type { OperatorRole, PackageArtifact } from '@/lib/mts/types';
import { formatUtcDateTime } from '@/lib/utils';
import { DataTable, type DataColumn } from '../ui/DataTable';
import { ModalDialog } from '../ui/ModalDialog';
import { PageHeader } from '../ui/PageHeader';
import { FilterBar, SearchBar } from '../ui/SearchAndFilter';
import { EmptyState } from '../ui/States';
import { StatusBadge } from '../ui/StatusBadge';

interface RepositoryViewProps {
  mode: 'software' | 'drivers';
  packages: PackageArtifact[];
  actorRole: OperatorRole;
  globalSearch: string;
  onRegisterPackage: (payload: {
    name: string;
    category: 'software' | 'driver' | 'configuration';
    version: string;
    publisher: string;
    sha256: string;
    compatibility: string;
    sizeMb: number;
    signatureStatus: 'signed_trusted' | 'unsigned' | 'expired';
  }) => Promise<boolean>;
  onUpdatePackageStatus: (
    packageId: string,
    approvalStatus: 'approved' | 'pending_review' | 'deprecated'
  ) => Promise<void>;
}

export function RepositoryView({
  mode,
  packages,
  actorRole,
  globalSearch,
  onRegisterPackage,
  onUpdatePackageStatus,
}: RepositoryViewProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [registerOpen, setRegisterOpen] = useState(false);

  const [name, setName] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [publisher, setPublisher] = useState('');
  const [sha256, setSha256] = useState(
    'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3'
  );
  const [compatibility, setCompatibility] = useState('Windows 11 x64');
  const [sizeMb, setSizeMb] = useState(42);
  const [signatureStatus, setSignatureStatus] = useState<
    'signed_trusted' | 'unsigned' | 'expired'
  >('signed_trusted');
  const [saving, setSaving] = useState(false);

  const combinedSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    const targetCategory = mode === 'drivers' ? 'driver' : 'software';
    return packages.filter((p) => {
      if (p.category !== targetCategory) return false;
      if (combinedSearch) {
        const hay = `${p.name} ${p.publisher} ${p.version} ${p.sha256}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [packages, mode, combinedSearch]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !publisher.trim()) return;
    setSaving(true);
    try {
      const ok = await onRegisterPackage({
        name: name.trim(),
        category: mode === 'drivers' ? 'driver' : 'software',
        version: version.trim(),
        publisher: publisher.trim(),
        sha256: sha256.trim(),
        compatibility: compatibility.trim(),
        sizeMb,
        signatureStatus,
      });
      if (ok) {
        setRegisterOpen(false);
        setName('');
        setPublisher('');
      }
    } finally {
      setSaving(false);
    }
  };

  const columns: DataColumn<PackageArtifact>[] = [
    {
      key: 'name',
      header: mode === 'drivers' ? 'Driver Package' : 'Application Package',
      render: (p) => (
        <div>
          <div className="font-semibold text-[#17324F]">{p.name}</div>
          <div className="text-xs text-[#718096]">
            {p.publisher} · v{p.version} ·{' '}
            <span className="font-mono tabular-nums">{p.sizeMb} MB</span>
          </div>
        </div>
      ),
    },
    {
      key: 'checksum',
      header: 'SHA-256 Checksum',
      render: (p) => (
        <div className="font-mono text-[11px] text-[#718096]" title={p.sha256}>
          {p.sha256.slice(0, 14)}…{p.sha256.slice(-6)}
        </div>
      ),
    },
    {
      key: 'signature',
      header: 'Code Signature',
      render: (p) => <StatusBadge label={p.signatureStatus} />,
    },
    {
      key: 'approval',
      header: 'Policy Approval',
      render: (p) => <StatusBadge label={p.approvalStatus} />,
    },
    {
      key: 'updated',
      header: 'Updated',
      align: 'right',
      render: (p) => (
        <span className="font-mono text-xs tabular-nums text-[#718096]">
          {formatUtcDateTime(p.updatedAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Governance',
      align: 'right',
      render: (p) => (
        <div className="flex justify-end gap-1.5">
          {p.approvalStatus !== 'approved' && (
            <button
              type="button"
              disabled={actorRole !== 'admin'}
              onClick={() => void onUpdatePackageStatus(p.id, 'approved')}
              className="inline-flex items-center gap-1 rounded-md bg-[#123B68] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0B315C] disabled:opacity-45"
            >
              <Check className="h-3 w-3" aria-hidden="true" />
              <span>Approve</span>
            </button>
          )}
          {p.approvalStatus !== 'deprecated' && (
            <button
              type="button"
              disabled={actorRole !== 'admin'}
              onClick={() => void onUpdatePackageStatus(p.id, 'deprecated')}
              className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#718096] hover:text-[#C63D46] disabled:opacity-45"
            >
              <XCircle className="h-3 w-3" aria-hidden="true" />
              <span>Deprecate</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        sectionLabel="Automation Management"
        title={mode === 'drivers' ? 'Signed Driver Repository' : 'Software Deployment Catalog'}
        description="Cryptographic SHA-256 verification and Authenticode signature policy enforcement. Unsigned or expired packages are blocked from production approval."
        actions={
          <button
            type="button"
            disabled={actorRole === 'viewer'}
            onClick={() => setRegisterOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#123B68] px-3.5 text-xs font-semibold text-white hover:bg-[#0B315C] disabled:opacity-45"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Register {mode === 'drivers' ? 'Driver' : 'Package'}</span>
          </button>
        }
      />

      <div className="flex items-center gap-2.5 rounded-[12px] border border-[#F2DFAA] bg-[#FFF5D8] px-4 py-3 text-xs text-[#C18A16]">
        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Security Policy: Packages with <strong className="font-semibold">UNSIGNED</strong> or{' '}
          <strong className="font-semibold">EXPIRED</strong> signatures are rejected by{' '}
          <code className="font-mono">PATCH /api/v1/packages</code> (HTTP 422) if approval is attempted.
        </span>
      </div>

      <FilterBar>
        <SearchBar
          value={localSearch}
          onChange={setLocalSearch}
          placeholder="Search package name, publisher, SHA-256…"
          className="w-full sm:w-[280px]"
        />
      </FilterBar>

      {filtered.length === 0 ? (
        <EmptyState
          icon={mode === 'drivers' ? Cpu : Package}
          title="No matching packages"
          description="Register a verified package or adjust your search query."
        />
      ) : (
        <DataTable columns={columns} rows={filtered} rowKey={(p) => p.id} />
      )}

      <ModalDialog
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title={`Register ${mode === 'drivers' ? 'Driver' : 'Software'} Artifact`}
        subtitle="New packages enter pending review until an administrator verifies code signature status."
      >
        <form onSubmit={handleRegister} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="pkg-name" className="block font-semibold text-[#17324F]">
                Package Name
              </label>
              <input
                id="pkg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Ricoh PCL6 Universal Driver"
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 text-[#17324F]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="pkg-pub" className="block font-semibold text-[#17324F]">
                Publisher
              </label>
              <input
                id="pkg-pub"
                type="text"
                required
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
                placeholder="e.g., Ricoh Company, Ltd."
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 text-[#17324F]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="pkg-ver" className="block font-semibold text-[#17324F]">
                Version
              </label>
              <input
                id="pkg-ver"
                type="text"
                required
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 font-mono text-[#17324F]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="pkg-sig" className="block font-semibold text-[#17324F]">
                Code Signature
              </label>
              <select
                id="pkg-sig"
                value={signatureStatus}
                onChange={(e) =>
                  setSignatureStatus(
                    e.target.value as 'signed_trusted' | 'unsigned' | 'expired'
                  )
                }
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[#17324F]"
              >
                <option value="signed_trusted">Signed (Trusted Root)</option>
                <option value="unsigned">Unsigned</option>
                <option value="expired">Expired Certificate</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="pkg-sha" className="block font-semibold text-[#17324F]">
              SHA-256 Digest
            </label>
            <input
              id="pkg-sha"
              type="text"
              required
              value={sha256}
              onChange={(e) => setSha256(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 font-mono text-[#17324F]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="pkg-os" className="block font-semibold text-[#17324F]">
                OS Compatibility
              </label>
              <input
                id="pkg-os"
                type="text"
                required
                value={compatibility}
                onChange={(e) => setCompatibility(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 text-[#17324F]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="pkg-size" className="block font-semibold text-[#17324F]">
                Size (MB)
              </label>
              <input
                id="pkg-size"
                type="number"
                min={1}
                value={sizeMb}
                onChange={(e) => setSizeMb(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 font-mono text-[#17324F]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRegisterOpen(false)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 font-semibold text-[#17324F]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#123B68] px-4 py-2 font-semibold text-white hover:bg-[#0B315C]"
            >
              {saving ? 'Registering…' : 'Register Artifact'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </section>
  );
}
