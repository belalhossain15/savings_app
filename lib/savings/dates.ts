/**
 * Timezone-aware calendar helpers.
 *
 * A "date key" is a `YYYY-MM-DD` string representing a calendar day in the
 * user's configured timezone. All arithmetic on date keys is done in UTC so
 * the device's own timezone or DST never shifts a calendar day.
 */

export type DateKey = string;

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const WEEKDAYS_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Monday-first single letter labels for calendars. */
export const WEEKDAY_LETTERS_MON = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const WEEKDAY_SHORT_MON = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function dateKeyFrom(year: number, month: number, day: number): DateKey {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

export function partsOf(dateKey: DateKey): { year: number; month: number; day: number } {
  const match = DATE_KEY_RE.exec(dateKey);
  if (!match) throw new Error(`Invalid date key: ${dateKey}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function isValidDateKey(value: string): boolean {
  const match = DATE_KEY_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

function utcMs(dateKey: DateKey): number {
  const { year, month, day } = partsOf(dateKey);
  return Date.UTC(year, month - 1, day);
}

export function addDays(dateKey: DateKey, days: number): DateKey {
  const { year, month, day } = partsOf(dateKey);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dateKeyFrom(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Whole days between two date keys (a − b). */
export function diffDays(a: DateKey, b: DateKey): number {
  return Math.round((utcMs(a) - utcMs(b)) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(dateKey: DateKey): number {
  return new Date(utcMs(dateKey)).getUTCDay();
}

/** Monday of the ISO week containing `dateKey`. */
export function startOfWeek(dateKey: DateKey): DateKey {
  return addDays(dateKey, -((weekdayOf(dateKey) + 6) % 7));
}

export function monthKeyOf(dateKey: DateKey): string {
  return dateKey.slice(0, 7);
}

export function startOfMonth(dateKey: DateKey): DateKey {
  const { year, month } = partsOf(dateKey);
  return dateKeyFrom(year, month, 1);
}

export function endOfMonth(dateKey: DateKey): DateKey {
  const { year, month } = partsOf(dateKey);
  return dateKeyFrom(year, month, daysInMonth(year, month));
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addMonthsToMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const total = Number(yStr) * 12 + (Number(mStr) - 1) + delta;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12 + 1;
  return `${String(year).padStart(4, '0')}-${pad2(month)}`;
}

/** Add months to a date key, clamping the day to the target month's length. */
export function addMonthsToDateKey(dateKey: DateKey, delta: number): DateKey {
  const { year, month, day } = partsOf(dateKey);
  const total = year * 12 + (month - 1) + delta;
  const targetYear = Math.floor(total / 12);
  const targetMonth = ((total % 12) + 12) % 12 + 1;
  return dateKeyFrom(targetYear, targetMonth, Math.min(day, daysInMonth(targetYear, targetMonth)));
}

export function monthKeyRange(monthKey: string): { start: DateKey; end: DateKey } {
  const start = `${monthKey}-01`;
  return { start, end: endOfMonth(start) };
}

export function compareDateKeys(a: DateKey, b: DateKey): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** Inclusive list of date keys from `from` to `to`. Empty when from > to. */
export function eachDay(from: DateKey, to: DateKey): DateKey[] {
  const out: DateKey[] = [];
  if (from > to) return out;
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 40_000) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return out;
}

/* ── Timezone-aware "now" helpers ──────────────────────────────────────────── */

const zonedFormatterCache = new Map<string, Intl.DateTimeFormat>();

function zonedFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = zonedFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    zonedFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function zonedParts(
  date: Date,
  timeZone: string,
): { year: number; month: number; day: number; hour: number; minute: number } {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = zonedFormatter(timeZone).formatToParts(date);
  } catch {
    // Unknown timezone: fall back to UTC rather than crashing the UI.
    parts = zonedFormatter('UTC').formatToParts(date);
  }
  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '0';
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')) % 24,
    minute: Number(get('minute')),
  };
}

/** Calendar date of an instant in a timezone. */
export function toDateKey(date: Date, timeZone: string): DateKey {
  const p = zonedParts(date, timeZone);
  return dateKeyFrom(p.year, p.month, p.day);
}

export function todayInTimeZone(timeZone: string, now: Date = new Date()): DateKey {
  return toDateKey(now, timeZone);
}

/** 0–23 hour of the day in the given timezone. */
export function hourInTimeZone(timeZone: string, now: Date = new Date()): number {
  return zonedParts(now, timeZone).hour;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/* ── Display formatting (independent of device timezone) ───────────────────── */

export function monthName(month: number, short = false): string {
  const list = short ? MONTHS_SHORT : MONTHS_LONG;
  return list[Math.min(Math.max(month, 1), 12) - 1] ?? '';
}

export function formatDateLong(dateKey: DateKey): string {
  const { year, month, day } = partsOf(dateKey);
  return `${monthName(month)} ${day}, ${year}`;
}

export function formatDateFull(dateKey: DateKey): string {
  return `${WEEKDAYS_LONG[weekdayOf(dateKey)]}, ${formatDateLong(dateKey)}`;
}

export function formatDateMedium(dateKey: DateKey): string {
  const { year, month, day } = partsOf(dateKey);
  return `${monthName(month, true)} ${day}, ${year}`;
}

export function formatDateShort(dateKey: DateKey): string {
  const { month, day } = partsOf(dateKey);
  return `${monthName(month, true)} ${day}`;
}

export function formatMonthYear(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  return `${monthName(Number(mStr))} ${yStr}`;
}

export function formatMonthShort(monthKey: string): string {
  const [, mStr] = monthKey.split('-');
  return monthName(Number(mStr), true);
}

export function weekdayShort(dateKey: DateKey): string {
  return WEEKDAYS_SHORT[weekdayOf(dateKey)] ?? '';
}

export function weekdayLong(dateKey: DateKey): string {
  return WEEKDAYS_LONG[weekdayOf(dateKey)] ?? '';
}

/** "Today" / "Yesterday" / "Tomorrow", or null for other dates. */
export function relativeDayLabel(dateKey: DateKey, today: DateKey): string | null {
  const delta = diffDays(dateKey, today);
  if (delta === 0) return 'Today';
  if (delta === -1) return 'Yesterday';
  if (delta === 1) return 'Tomorrow';
  return null;
}

const timeFormatterCache = new Map<string, Intl.DateTimeFormat>();

/** "9:34 PM" in the given timezone. */
export function formatTime(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  let formatter = timeFormatterCache.get(timeZone);
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'UTC',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    }
    timeFormatterCache.set(timeZone, formatter);
  }
  return formatter.format(date);
}

/** "Dec 25, 2026 · 9:34 PM" in the given timezone. */
export function formatDateTime(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${formatDateMedium(toDateKey(date, timeZone))} · ${formatTime(iso, timeZone)}`;
}

/** Validate an "HH:MM" 24-hour time string. */
export function isValidTimeString(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** "21:00" → "9:00 PM" */
export function formatTimeLabel(value: string): string {
  const [hStr, mStr] = value.split(':');
  const hours = Number(hStr);
  const minutes = Number(mStr);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return value;
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${pad2(minutes)} ${suffix}`;
}
