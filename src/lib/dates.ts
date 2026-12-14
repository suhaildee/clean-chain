/**
 * Local-date helpers. A "LocalDate" is an ISO calendar date string (YYYY-MM-DD)
 * in a user's own timezone. All day arithmetic is done on these strings via UTC,
 * so it never drifts with daylight saving.
 */
export type LocalDate = string;

const partsCache = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = partsCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    partsCache.set(timeZone, f);
  }
  return f;
}

/** The wall-clock date and time of an instant in a timezone. */
export function zonedParts(instant: Date, timeZone: string) {
  const parts = formatter(timeZone).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}` as LocalDate,
    hour: Number(get('hour')),
    minute: Number(get('minute')),
  };
}

export function localDate(instant: Date, timeZone: string): LocalDate {
  return zonedParts(instant, timeZone).date;
}

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

function toUTC(d: LocalDate): number {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, day);
}

function fromUTC(ms: number): LocalDate {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(d: LocalDate, n: number): LocalDate {
  return fromUTC(toUTC(d) + n * 86_400_000);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: LocalDate, b: LocalDate): number {
  return Math.round((toUTC(b) - toUTC(a)) / 86_400_000);
}

/** Every date from start to end, inclusive. Empty when end is before start. */
export function dateRange(start: LocalDate, end: LocalDate): LocalDate[] {
  const out: LocalDate[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

/** "Mon 14 Dec" style label, for UI. */
export function shortLabel(d: LocalDate): string {
  return new Date(toUTC(d)).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** "Monday 14 December" style label, for UI. */
export function longLabel(d: LocalDate): string {
  return new Date(toUTC(d)).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}
