'use client';

import { useState } from 'react';
import { Check, Copy, KeyRound, Laptop } from 'lucide-react';
import type { Facility, OperatorRole } from '@/lib/mts/types';
import { formatUtcTime } from '@/lib/utils';

export interface MaskedTokenRecord {
  id: string;
  organizationId: string;
  facilityId: string;
  tokenPrefix: string;
  issuedBy: string;
  expiresAt: string;
  consumedAt: string | null;
  consumedByDeviceId: string | null;
  createdAt: string;
}

interface EnrollmentPanelProps {
  organizationId: string;
  facilities: Facility[];
  tokens: MaskedTokenRecord[];
  actorRole: OperatorRole;
  onIssueToken: (facilityId: string, ttlMinutes: number) => Promise<string | null>;
  onEnrollEndpoint: (payload: {
    enrollmentToken: string;
    hostname: string;
    hardwareFingerprint: string;
    osVersion: string;
    agentVersion: string;
  }) => Promise<void>;
}

export function EnrollmentPanel({
  facilities,
  tokens,
  actorRole,
  onIssueToken,
  onEnrollEndpoint,
}: EnrollmentPanelProps) {
  const [facilityId, setFacilityId] = useState<string>(facilities[0]?.id ?? '');
  const [ttlMinutes, setTtlMinutes] = useState<number>(60);
  const [issuedPlaintext, setIssuedPlaintext] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [issuing, setIssuing] = useState(false);

  // Live endpoint enrollment verifier fields
  const [tokenInput, setTokenInput] = useState('');
  const [hostname, setHostname] = useState('SEA-TEST-WKS-05');
  const [fingerprint, setFingerprint] = useState('TPM2-55D9-C402-9108');
  const [osVersion, setOsVersion] = useState('Windows 11 Enterprise 24H2');
  const [enrolling, setEnrolling] = useState(false);

  const effectiveFacilityId = facilities.some((f) => f.id === facilityId)
    ? facilityId
    : facilities[0]?.id ?? '';

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveFacilityId) return;
    setIssuing(true);
    try {
      const plaintext = await onIssueToken(effectiveFacilityId, ttlMinutes);
      if (plaintext) {
        setIssuedPlaintext(plaintext);
        setTokenInput(plaintext);
      }
    } finally {
      setIssuing(false);
    }
  };

  const handleCopy = async () => {
    if (!issuedPlaintext) return;
    await navigator.clipboard.writeText(issuedPlaintext);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setEnrolling(true);
    try {
      await onEnrollEndpoint({
        enrollmentToken: tokenInput.trim(),
        hostname: hostname.trim(),
        hardwareFingerprint: fingerprint.trim(),
        osVersion: osVersion.trim(),
        agentVersion: '1.0.0-sprint1',
      });
    } finally {
      setEnrolling(false);
    }
  };

  return (
    <section aria-labelledby="enrollment-heading" className="space-y-6">
      <div className="border-b border-[#E2E8F0] pb-5">
        <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#168B8B]">
          Workspace
        </div>
        <h1 id="enrollment-heading" className="mt-1 font-display text-2xl font-bold tracking-tight text-[#17324F] sm:text-[28px]">
          MTS Agent & Secure Device Enrollment
        </h1>
        <p className="mt-1 text-sm text-[#718096]">
          Issue single-use, facility-scoped tokens stored as SHA-256 hashes and verify Windows endpoint registration.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Token Generator */}
        <div className="space-y-5 rounded-[12px] border border-[#E2E8F0] bg-white p-5 lg:col-span-6">
          <h2 className="font-display text-base font-semibold text-[#17324F]">
            01. Issue Single-Use Enrollment Token
          </h2>

          <form onSubmit={handleIssue} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="enroll-facility" className="block text-xs font-semibold text-[#718096]">
                Target Facility
              </label>
              <select
                id="enroll-facility"
                value={effectiveFacilityId}
                onChange={(e) => setFacilityId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#17324F] focus:border-[#123B68] focus:outline-none"
              >
                {facilities.map((fac) => (
                  <option key={fac.id} value={fac.id}>
                    {fac.name} ({fac.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="enroll-ttl" className="block text-xs font-semibold text-[#718096]">
                Token Expiration (Minutes)
              </label>
              <select
                id="enroll-ttl"
                value={ttlMinutes}
                onChange={(e) => setTtlMinutes(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono text-sm tabular-nums text-[#17324F] focus:border-[#123B68] focus:outline-none"
              >
                <option value={15}>15 minutes</option>
                <option value={60}>60 minutes</option>
                <option value={240}>240 minutes</option>
                <option value={1440}>24 hours</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={issuing || !effectiveFacilityId || actorRole === 'viewer'}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#123B68] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0B315C] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{issuing ? 'Generating Token…' : 'Generate Enrollment Token'}</span>
            </button>
          </form>

          {issuedPlaintext && (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-medium text-slate-700">
                One-time enrollment secret (shown once; stored only as SHA-256 hash)
              </div>
              <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2">
                <code className="truncate font-mono text-xs text-slate-900">{issuedPlaintext}</code>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="border-t border-slate-100 pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Issued Token Registry
            </h4>
            <div className="mt-3 divide-y divide-slate-100 text-xs">
              {tokens.slice(0, 5).map((tok) => (
                <div key={tok.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <div className="font-mono font-medium text-slate-900">{tok.tokenPrefix}…</div>
                    <div className="text-slate-500">
                      Issued by {tok.issuedBy} <span aria-hidden="true">·</span> Expires{' '}
                      <span className="font-mono tabular-nums">
                        {formatUtcTime(tok.expiresAt, false)}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`font-semibold ${
                      tok.consumedAt ? 'text-slate-500' : 'text-emerald-700'
                    }`}
                  >
                    {tok.consumedAt ? 'Consumed' : 'Active'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Agent Registration Handshake Test */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              02. Verify Workstation Enrollment Handshake
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Exercises the live <code className="font-mono">POST /api/v1/enroll</code> contract used by{' '}
              <code className="font-mono">MTS.Agent.Windows</code>.
            </p>
          </div>

          <form onSubmit={handleEnroll} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="agent-token" className="block text-xs font-medium text-slate-600">
                Enrollment Token
              </label>
              <input
                id="agent-token"
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste generated MTS-ENR_… token"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="agent-host" className="block text-xs font-medium text-slate-600">
                  Workstation Hostname
                </label>
                <input
                  id="agent-host"
                  type="text"
                  value={hostname}
                  onChange={(e) => setHostname(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="agent-tpm" className="block text-xs font-medium text-slate-600">
                  Hardware Fingerprint
                </label>
                <input
                  id="agent-tpm"
                  type="text"
                  value={fingerprint}
                  onChange={(e) => setFingerprint(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="agent-os" className="block text-xs font-medium text-slate-600">
                Operating System Build
              </label>
              <input
                id="agent-os"
                type="text"
                value={osVersion}
                onChange={(e) => setOsVersion(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={enrolling || !tokenInput.trim()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Laptop className="h-4 w-4" aria-hidden="true" />
              <span>{enrolling ? 'Registering Endpoint…' : 'Register Endpoint via Token'}</span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
