export function monthKey(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toISOString().slice(0, 7);
}

export function lastNMonths(n: number, nowIso: string): string[] {
  const months: string[] = [];
  const now = new Date(nowIso);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(d.toISOString().slice(0, 7));
  }
  return months;
}

export function lastNDays(n: number, nowIso: string): string[] {
  const days: string[] = [];
  const base = new Date(nowIso);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

export function safeRate(part: number, whole: number): number {
  if (whole === 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

export function monthEnd(ym: string): string {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const d = new Date(y, m, 0);
  return d.toISOString().slice(0, 10);
}

export function isWorkday(dateYmd: string): boolean {
  const day = new Date(dateYmd).getUTCDay();
  return day !== 0 && day !== 6;
}

export function workdaysElapsedInMonth(nowYmd: string): number {
  const [y, m] = nowYmd.slice(0, 7).split('-').map(Number) as [number, number];
  let count = 0;
  for (let d = 1; d <= parseInt(nowYmd.slice(8, 10)); d++) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCDay() !== 0 && dt.getUTCDay() !== 6) count++;
  }
  return count;
}
