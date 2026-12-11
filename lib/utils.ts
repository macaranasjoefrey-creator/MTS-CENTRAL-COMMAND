import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatUtcTime(iso: string, includeSeconds = true): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const isoStr = d.toISOString()
  return includeSeconds ? `${isoStr.slice(11, 19)} UTC` : `${isoStr.slice(11, 16)} UTC`
}

export function formatUtcDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const isoStr = d.toISOString()
  return `${isoStr.slice(0, 10)} ${isoStr.slice(11, 19)} UTC`
}
