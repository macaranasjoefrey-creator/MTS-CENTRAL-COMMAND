'use client';

import type { ReactNode } from 'react';

interface PageHeaderProps {
  sectionLabel: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

export function PageHeader({ sectionLabel, title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#168B8B]">
          {sectionLabel}
        </div>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#17324F] text-balance sm:text-[28px]">
          {title}
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-[#718096]">{description}</p>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
      )}
    </div>
  );
}
