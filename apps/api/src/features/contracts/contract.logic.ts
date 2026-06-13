import type { ContractStatus } from '@worksphere/shared';

export function daysUntil(dateIso: string, nowIso: string): number {
  const ms = new Date(dateIso).getTime() - new Date(nowIso).getTime();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

export function computeStatus(
  endDateIso: string | null,
  reminderDays: number,
  nowIso: string,
): 'active' | 'expiring_soon' | 'expired' {
  if (!endDateIso) return 'active';
  const days = daysUntil(endDateIso, nowIso);
  if (days < 0) return 'expired';
  if (days <= reminderDays) return 'expiring_soon';
  return 'active';
}

export function nextContractNumber(year: number, seq: number): string {
  return `CT-${year}-${String(seq).padStart(4, '0')}`;
}
