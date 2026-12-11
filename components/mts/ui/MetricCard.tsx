'use client';

import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  icon: LucideIcon;
  label: string;
  value: number | string;
  description: string;
  trend?: string;
  accent?: 'navy' | 'teal' | 'success' | 'warning' | 'error';
}

const ACCENT_ICON_STYLE: Record<NonNullable<MetricCardProps['accent']>, string> = {
  navy: 'bg-[#EAF3FC] text-[#123B68]',
  teal: 'bg-[#E3F4F2] text-[#168B8B]',
  success: 'bg-[#E6F5EC] text-[#168653]',
  warning: 'bg-[#FFF5D8] text-[#C18A16]',
  error: 'bg-[#FCEBED] text-[#C63D46]',
};

export function MetricCard({
  icon: Icon,
  label,
  value,
  description,
  trend,
  accent = 'navy',
}: MetricCardProps) {
  return (
    <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-[#718096]">
          {label}
        </span>
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${ACCENT_ICON_STYLE[accent]}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <div className="font-mono text-3xl font-bold tabular-nums tracking-tight text-[#17324F]">
          {value}
        </div>
        {trend && (
          <span className="text-xs font-medium text-[#168B8B]">{trend}</span>
        )}
      </div>

      <p className="mt-1.5 text-xs text-[#718096]">{description}</p>
    </div>
  );
}
