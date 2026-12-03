import type { GradingScale } from '@/lib/types';

export function gradeForPercent(percent: number, scales: GradingScale[]): GradingScale | null {
  if (!scales.length) return null;
  return (
    scales.find((s) => percent >= Number(s.min_percent) && percent <= Number(s.max_percent)) ?? null
  );
}

export const TERMS = ['fa1', 'fa2', 'fa3', 'fa4', 'sa1', 'sa2'] as const;
export type Term = (typeof TERMS)[number];

export const TERM_LABELS: Record<Term, string> = {
  fa1: 'FA1',
  fa2: 'FA2',
  fa3: 'FA3',
  fa4: 'FA4',
  sa1: 'SA1',
  sa2: 'SA2',
};

export function formatPercent(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return `${Number(n).toFixed(1)}%`;
}
