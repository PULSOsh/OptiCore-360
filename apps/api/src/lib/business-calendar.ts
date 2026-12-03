const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const fortalezaCalendar = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Fortaleza',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function isValidCalendarDate(value: string): boolean {
  if (!datePattern.test(value) || value.startsWith('0000-')) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function businessDateKey(date: Date): string {
  const parts = fortalezaCalendar.formatToParts(date);
  const part = (type: 'year' | 'month' | 'day') => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year').padStart(4, '0')}-${part('month')}-${part('day')}`;
}

export function shiftCalendarDay(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Search the first instant of the business date so historical offset changes
// do not move the boundary or turn a local day into a fixed 24-hour interval.
export function startOfBusinessDay(value: string): Date {
  const midnightUtc = new Date(`${value}T00:00:00.000Z`).getTime();
  let low = midnightUtc - 24 * 60 * 60 * 1000;
  let high = midnightUtc + 24 * 60 * 60 * 1000;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (businessDateKey(new Date(middle)) < value) low = middle + 1;
    else high = middle;
  }
  return new Date(low);
}

export function currentBusinessMonth(now = new Date()): string {
  return businessDateKey(now).slice(0, 7);
}

export function businessMonthRange(year: number, month: number): { start: Date; end: Date } {
  const first = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
  const next = new Date(`${first}T00:00:00.000Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { start: startOfBusinessDay(first), end: startOfBusinessDay(next.toISOString().slice(0, 10)) };
}
