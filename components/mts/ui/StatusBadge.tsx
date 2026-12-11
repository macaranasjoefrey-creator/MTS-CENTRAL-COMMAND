'use client';

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';

export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'teal' | 'neutral';

const TONE_MAP: Record<StatusTone, string> = {
  success: 'bg-[#E6F5EC] text-[#168653] border-[#C6E8D4]',
  warning: 'bg-[#FFF5D8] text-[#C18A16] border-[#F2DFAA]',
  error: 'bg-[#FCEBED] text-[#C63D46] border-[#F6C8CC]',
  info: 'bg-[#EAF3FC] text-[#2875B9] border-[#C8DFF5]',
  teal: 'bg-[#E3F4F2] text-[#168B8B] border-[#BBE4E0]',
  neutral: 'bg-[#F4F7FA] text-[#718096] border-[#E2E8F0]',
};

export function inferStatusTone(status: string): StatusTone {
  const s = status.toLowerCase();
  if (
    s === 'online' ||
    s === 'completed' ||
    s === 'solved' ||
    s === 'approved' ||
    s === 'deployed' ||
    s === 'signed_trusted' ||
    s === 'verified' ||
    s === 'ready' ||
    s === 'resolved' ||
    s === 'verified_success' ||
    s === 'identified' ||
    s === 'synced' ||
    s === 'delivered' ||
    s === 'sent_local_ledger'
  ) {
    return 'success';
  }
  if (
    s === 'degraded' ||
    s === 'attention_required' ||
    s === 'pending_approval' ||
    s === 'awaiting_approval' ||
    s === 'pending_human' ||
    s === 'pending_review' ||
    s === 'pending' ||
    s === 'requires_human_approval' ||
    s === 'human_review_required' ||
    s === 'human_escalation_recommended' ||
    s === 'partially_resolved' ||
    s === 'queued_retry' ||
    s === 'unavailable_deterministic_fallback' ||
    s === 'unidentified_manual_triage' ||
    s === 'unsigned'
  ) {
    return 'warning';
  }
  if (
    s === 'offline' ||
    s === 'failed' ||
    s === 'rejected' ||
    s === 'cancelled' ||
    s === 'escalated' ||
    s === 'expired' ||
    s === 'blocked_unknown_module' ||
    s === 'verification_failed' ||
    s === 'device_offline' ||
    s === 'deprecated'
  ) {
    return 'error';
  }
  if (
    s === 'queued' ||
    s === 'running' ||
    s === 'analyzing' ||
    s === 'in_progress' ||
    s === 'open' ||
    s === 'new_ticket' ||
    s === 'classifying' ||
    s === 'device_identifying' ||
    s === 'diagnosing' ||
    s === 'ai_analyzing' ||
    s === 'remediating' ||
    s === 'verifying'
  ) {
    return 'info';
  }
  if (s === 'proposal_ready' || s === 'approved_for_queue' || s === 'maintenance') {
    return 'teal';
  }
  return 'neutral';
}

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  showIcon?: boolean;
}

export function StatusBadge({ label, tone, showIcon = true }: StatusBadgeProps) {
  const resolvedTone = tone ?? inferStatusTone(label);
  const formatted = label.replaceAll('_', ' ').toUpperCase();

  const Icon =
    resolvedTone === 'success'
      ? CheckCircle2
      : resolvedTone === 'warning'
        ? AlertTriangle
        : resolvedTone === 'error'
          ? XCircle
          : resolvedTone === 'teal'
            ? Wrench
            : resolvedTone === 'info'
              ? Clock
              : Info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${TONE_MAP[resolvedTone]}`}
    >
      {showIcon && <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />}
      <span>{formatted}</span>
    </span>
  );
}
