/** Formats a Date as YYYY-MM-DD using local time. */
export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Parses YYYY-MM-DD as a local date (not UTC). */
export function parseIsoDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function today(): string {
  return toIsoDate(new Date());
}

export function addDays(iso: string, days: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

/** Monday of the week containing the given date. */
export function startOfWeek(iso: string): string {
  const d = parseIsoDate(iso);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow);
  return toIsoDate(d);
}

export function isMonday(iso: string): boolean {
  return parseIsoDate(iso).getDay() === 1;
}

/** "2026-10" for a date like "2026-10-14". */
export function periodOf(iso: string): string {
  return iso.slice(0, 7);
}

export function lastDayOfPeriod(period: string): string {
  const [y, m] = period.split('-').map(Number);
  return toIsoDate(new Date(y, m, 0));
}

/** Last weekday (Mon-Fri) of a YYYY-MM period - the default pay date. */
export function defaultPayDate(period: string): string {
  const d = parseIsoDate(lastDayOfPeriod(period));
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() - 1);
  }
  return toIsoDate(d);
}

export function formatPeriod(period: string): string {
  const [y, m] = period.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
