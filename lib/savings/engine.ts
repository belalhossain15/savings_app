/**
 * Pure savings domain engine.
 *
 * Everything the UI shows about totals, streaks, progress, calendar days and
 * charts is derived here from rolls + transactions. No React, no I/O.
 *
 * Rules:
 *  - Only ACTIVE transactions (deletedAt === null) count toward savings.
 *  - Pending rolls never count toward totals or streaks.
 *  - A day counts as completed when an active transaction exists for the roll
 *    of that roll_date. Late confirmations count for the original roll_date.
 */

import type {
  AuditLog,
  CalendarDayState,
  DailyRoll,
  Profile,
  SavingsTransaction,
  TodayState,
} from '@/types/domain';
import {
  addDays,
  addMonthsToDateKey,
  addMonthsToMonthKey,
  dateKeyFrom,
  daysInMonth,
  diffDays,
  formatDateShort,
  monthKeyOf,
  monthName,
  startOfMonth,
  startOfWeek,
  toDateKey,
  weekdayOf,
  type DateKey,
} from './dates';

export interface ActiveDay {
  roll: DailyRoll;
  txn: SavingsTransaction;
}

export interface TodayView {
  state: TodayState;
  roll: DailyRoll | null;
  txn: SavingsTransaction | null;
  /** True when yesterday was inside the account's lifetime and had no roll. */
  yesterdayMissed: boolean;
}

export interface HistoryEntry {
  roll: DailyRoll;
  txn: SavingsTransaction | null;
  state: 'completed' | 'pending_past' | 'pending_today';
}

export interface SavingsStats {
  totalMinor: number;
  completedDays: number;
  pendingCount: number;
  totalRolls: number;
  currentStreak: number;
  bestStreak: number;
  thisWeekMinor: number;
  thisMonthMinor: number;
  thisYearMinor: number;
  avgPerSavedDayMinor: number;
  highestDayMinor: number;
  monthCompletedDays: number;
  monthElapsedDays: number;
  prevMonthSamePeriodMinor: number;
  /** Percentage change vs the same stretch of last month; null when there is no baseline. */
  monthTrendPct: number | null;
  todayCompleted: boolean;
  missedDays: number;
}

export interface MonthlyPoint {
  key: string;
  label: string;
  fullLabel: string;
  totalMinor: number;
  completedDays: number;
  isCurrent: boolean;
}

export type DailyPointState = 'completed' | 'pending' | 'missed' | 'none';

export interface DailyPoint {
  date: DateKey;
  label: string;
  weekday: string;
  totalMinor: number;
  state: DailyPointState;
}

export interface WeeklyPoint {
  weekStart: DateKey;
  weekEnd: DateKey;
  label: string;
  rangeLabel: string;
  totalMinor: number;
  completedDays: number;
  isCurrent: boolean;
}

export type HeatState = 'completed' | 'pending' | 'none' | 'future';

export interface HeatDay {
  date: DateKey;
  totalMinor: number;
  state: HeatState;
  isToday: boolean;
}

export interface HeatWeek {
  weekStart: DateKey;
  monthLabel: string | null;
  days: HeatDay[];
}

export interface CalendarCell {
  date: DateKey;
  day: number;
  state: CalendarDayState;
  roll: DailyRoll | null;
  txn: SavingsTransaction | null;
  isToday: boolean;
}

export interface MonthCalendar {
  year: number;
  month: number;
  firstDate: DateKey;
  cells: Array<CalendarCell | null>;
}

export interface MonthSummary {
  savedMinor: number;
  completedDays: number;
  pendingDays: number;
  missedDays: number;
  rolledDays: number;
}

/* ── Basic selectors ───────────────────────────────────────────────────────── */

export function isActiveTransaction(txn: SavingsTransaction): boolean {
  return txn.deletedAt === null;
}

/** Calendar date on which the account was created (in the profile's timezone). */
export function profileStartDate(profile: Pick<Profile, 'createdAt' | 'timezone'>): DateKey {
  return toDateKey(new Date(profile.createdAt), profile.timezone);
}

/** rollId → active transaction */
export function activeTransactionByRoll(transactions: SavingsTransaction[]): Map<string, SavingsTransaction> {
  const map = new Map<string, SavingsTransaction>();
  for (const txn of transactions) {
    if (txn.deletedAt === null) map.set(txn.dailyRollId, txn);
  }
  return map;
}

/** roll_date → { roll, active transaction } for completed days only. */
export function completedDaysMap(rolls: DailyRoll[], transactions: SavingsTransaction[]): Map<DateKey, ActiveDay> {
  const active = activeTransactionByRoll(transactions);
  const map = new Map<DateKey, ActiveDay>();
  for (const roll of rolls) {
    const txn = active.get(roll.id);
    if (txn) map.set(roll.rollDate, { roll, txn });
  }
  return map;
}

export function getTodayView(
  rolls: DailyRoll[],
  transactions: SavingsTransaction[],
  today: DateKey,
  firstActivityDate?: DateKey,
): TodayView {
  const roll = rolls.find((r) => r.rollDate === today) ?? null;
  const txn = roll ? (transactions.find((t) => t.dailyRollId === roll.id && t.deletedAt === null) ?? null) : null;
  const state: TodayState = roll ? (txn ? 'completed' : 'pending') : 'not_rolled';

  const yesterday = addDays(today, -1);
  const hadRollYesterday = rolls.some((r) => r.rollDate === yesterday);
  const yesterdayMissed = !hadRollYesterday && (firstActivityDate ? yesterday >= firstActivityDate : true);

  return { state, roll, txn, yesterdayMissed };
}

/** History rows, newest first. Deleted transactions are not shown (the roll is pending again). */
export function buildHistoryEntries(
  rolls: DailyRoll[],
  transactions: SavingsTransaction[],
  today: DateKey,
): HistoryEntry[] {
  const active = activeTransactionByRoll(transactions);
  return [...rolls]
    .sort((a, b) => (a.rollDate < b.rollDate ? 1 : a.rollDate > b.rollDate ? -1 : 0))
    .map((roll) => {
      const txn = active.get(roll.id) ?? null;
      const state: HistoryEntry['state'] = txn ? 'completed' : roll.rollDate === today ? 'pending_today' : 'pending_past';
      return { roll, txn, state };
    });
}

/* ── Streaks ───────────────────────────────────────────────────────────────── */

export function computeStreaks(
  completedDates: DateKey[],
  today: DateKey,
): { currentStreak: number; bestStreak: number } {
  const unique = Array.from(new Set(completedDates)).sort();
  const set = new Set(unique);

  // Current streak: count back from today (or yesterday if today is still open).
  let currentStreak = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor) && currentStreak < 100_000) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Best streak: longest run of consecutive completed dates.
  let bestStreak = 0;
  let run = 0;
  let previous: DateKey | null = null;
  for (const date of unique) {
    if (previous && diffDays(date, previous) === 1) run += 1;
    else run = 1;
    if (run > bestStreak) bestStreak = run;
    previous = date;
  }

  return { currentStreak, bestStreak };
}

/* ── Aggregate statistics ──────────────────────────────────────────────────── */

export function computeStats(
  rolls: DailyRoll[],
  transactions: SavingsTransaction[],
  today: DateKey,
  firstActivityDate?: DateKey,
): SavingsStats {
  const byDate = completedDaysMap(rolls, transactions);
  const rollDates = new Set(rolls.map((r) => r.rollDate));

  let totalMinor = 0;
  let highestDayMinor = 0;
  let thisWeekMinor = 0;
  let thisMonthMinor = 0;
  let thisYearMinor = 0;
  let monthCompletedDays = 0;
  let prevMonthSamePeriodMinor = 0;

  const todayParts = {
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
    day: Number(today.slice(8, 10)),
  };
  const todayMonthKey = monthKeyOf(today);
  const prevMonthKey = addMonthsToMonthKey(todayMonthKey, -1);
  const [prevYearStr, prevMonthStr] = prevMonthKey.split('-');
  const prevMonthDays = daysInMonth(Number(prevYearStr), Number(prevMonthStr));
  const prevCutoffDay = Math.min(todayParts.day, prevMonthDays);

  const weekStart = startOfWeek(today);
  const weekEnd = addDays(weekStart, 6);

  for (const [date, { txn }] of byDate) {
    const amount = txn.amountMinor;
    totalMinor += amount;
    if (amount > highestDayMinor) highestDayMinor = amount;

    if (date >= weekStart && date <= weekEnd) thisWeekMinor += amount;

    const mk = monthKeyOf(date);
    if (mk === todayMonthKey) {
      thisMonthMinor += amount;
      monthCompletedDays += 1;
    } else if (mk === prevMonthKey) {
      const day = Number(date.slice(8, 10));
      if (day <= prevCutoffDay) prevMonthSamePeriodMinor += amount;
    }

    if (date.slice(0, 4) === today.slice(0, 4)) thisYearMinor += amount;
  }

  const completedDates = Array.from(byDate.keys());
  const completedDays = completedDates.length;
  const { currentStreak, bestStreak } = computeStreaks(completedDates, today);

  const pendingCount = rolls.reduce((count, roll) => (byDate.get(roll.rollDate)?.roll.id === roll.id ? count : count + 1), 0);

  let monthTrendPct: number | null = null;
  if (prevMonthSamePeriodMinor > 0) {
    monthTrendPct = Math.round(((thisMonthMinor - prevMonthSamePeriodMinor) / prevMonthSamePeriodMinor) * 100);
  }

  // Days inside the account's lifetime (up to yesterday) that have no roll at all.
  let missedDays = 0;
  if (firstActivityDate) {
    let cursor = firstActivityDate;
    let guard = 0;
    while (cursor < today && guard < 40_000) {
      if (!rollDates.has(cursor)) missedDays += 1;
      cursor = addDays(cursor, 1);
      guard += 1;
    }
  }

  return {
    totalMinor,
    completedDays,
    pendingCount,
    totalRolls: rolls.length,
    currentStreak,
    bestStreak,
    thisWeekMinor,
    thisMonthMinor,
    thisYearMinor,
    avgPerSavedDayMinor: completedDays > 0 ? Math.round(totalMinor / completedDays) : 0,
    highestDayMinor,
    monthCompletedDays,
    monthElapsedDays: todayParts.day,
    prevMonthSamePeriodMinor,
    monthTrendPct,
    todayCompleted: byDate.has(today),
    missedDays,
  };
}

/* ── Time series ───────────────────────────────────────────────────────────── */

/** Totals for the last `months` calendar months (oldest first, current month last). */
export function monthlySeries(
  rolls: DailyRoll[],
  transactions: SavingsTransaction[],
  today: DateKey,
  months = 12,
): MonthlyPoint[] {
  const byDate = completedDaysMap(rolls, transactions);
  const totals = new Map<string, { minor: number; days: number }>();
  for (const [date, { txn }] of byDate) {
    const key = monthKeyOf(date);
    const entry = totals.get(key) ?? { minor: 0, days: 0 };
    entry.minor += txn.amountMinor;
    entry.days += 1;
    totals.set(key, entry);
  }

  const currentMonth = monthKeyOf(today);
  const points: MonthlyPoint[] = [];
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const key = addMonthsToMonthKey(currentMonth, -offset);
    const entry = totals.get(key) ?? { minor: 0, days: 0 };
    const [year, month] = key.split('-');
    points.push({
      key,
      label: monthName(Number(month), true),
      fullLabel: `${monthName(Number(month))} ${year}`,
      totalMinor: entry.minor,
      completedDays: entry.days,
      isCurrent: offset === 0,
    });
  }
  return points;
}

/** Per-day totals for the last `days` days ending today (oldest first). */
export function dailySeries(
  rolls: DailyRoll[],
  transactions: SavingsTransaction[],
  today: DateKey,
  days = 30,
  firstActivityDate?: DateKey,
): DailyPoint[] {
  const byDate = completedDaysMap(rolls, transactions);
  const rollDates = new Set(rolls.map((r) => r.rollDate));
  const points: DailyPoint[] = [];
  const start = addDays(today, -(days - 1));
  for (let i = 0; i < days; i += 1) {
    const date = addDays(start, i);
    const completed = byDate.get(date);
    let state: DailyPointState;
    if (completed) state = 'completed';
    else if (rollDates.has(date)) state = 'pending';
    else if (date < today && (!firstActivityDate || date >= firstActivityDate)) state = 'missed';
    else state = 'none';
    points.push({
      date,
      label: formatDateShort(date),
      weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekdayOf(date)] ?? '',
      totalMinor: completed?.txn.amountMinor ?? 0,
      state,
    });
  }
  return points;
}

/** Monday-to-Sunday weekly totals for the last `weeks` weeks (oldest first). */
export function weeklySeries(
  rolls: DailyRoll[],
  transactions: SavingsTransaction[],
  today: DateKey,
  weeks = 8,
): WeeklyPoint[] {
  const byDate = completedDaysMap(rolls, transactions);
  const currentWeekStart = startOfWeek(today);
  const points: WeeklyPoint[] = [];
  for (let offset = weeks - 1; offset >= 0; offset -= 1) {
    const weekStart = addDays(currentWeekStart, -7 * offset);
    const weekEnd = addDays(weekStart, 6);
    let totalMinor = 0;
    let completedDays = 0;
    for (let d = 0; d < 7; d += 1) {
      const day = byDate.get(addDays(weekStart, d));
      if (day) {
        totalMinor += day.txn.amountMinor;
        completedDays += 1;
      }
    }
    points.push({
      weekStart,
      weekEnd,
      label: formatDateShort(weekStart),
      rangeLabel: `${formatDateShort(weekStart)} – ${formatDateShort(weekEnd)}`,
      totalMinor,
      completedDays,
      isCurrent: offset === 0,
    });
  }
  return points;
}

/** Calendar heatmap grid: `weeks` columns (Monday→Sunday rows), ending with the current week. */
export function buildHeatmap(
  rolls: DailyRoll[],
  transactions: SavingsTransaction[],
  today: DateKey,
  weeks = 26,
): HeatWeek[] {
  const byDate = completedDaysMap(rolls, transactions);
  const rollDates = new Set(rolls.map((r) => r.rollDate));
  const currentWeekStart = startOfWeek(today);
  const firstWeekStart = addDays(currentWeekStart, -7 * (weeks - 1));

  const result: HeatWeek[] = [];
  let previousMonthKey = '';
  let lastLabelWeek = -Infinity;
  for (let w = 0; w < weeks; w += 1) {
    const weekStart = addDays(firstWeekStart, w * 7);
    const mondayMonthKey = monthKeyOf(weekStart);
    // Label the first column and each new month, but skip a boundary that lands
    // right after the previous label (e.g. a 1-week month) so labels never collide.
    let monthLabel: string | null = null;
    if (w === 0 || (mondayMonthKey !== previousMonthKey && w - lastLabelWeek >= 3)) {
      monthLabel = monthName(Number(weekStart.slice(5, 7)), true);
      lastLabelWeek = w;
    }
    previousMonthKey = mondayMonthKey;

    const days: HeatDay[] = [];
    for (let d = 0; d < 7; d += 1) {
      const date = addDays(weekStart, d);
      const completed = byDate.get(date);
      let state: HeatState;
      if (date > today) state = 'future';
      else if (completed) state = 'completed';
      else if (rollDates.has(date)) state = 'pending';
      else state = 'none';
      days.push({
        date,
        totalMinor: completed?.txn.amountMinor ?? 0,
        state,
        isToday: date === today,
      });
    }
    result.push({ weekStart, monthLabel, days });
  }
  return result;
}

/* ── Calendar ──────────────────────────────────────────────────────────────── */

export function buildMonthCalendar(
  year: number,
  month: number,
  rolls: DailyRoll[],
  transactions: SavingsTransaction[],
  today: DateKey,
  firstActivityDate?: DateKey,
): MonthCalendar {
  const active = activeTransactionByRoll(transactions);
  const rollByDate = new Map<DateKey, DailyRoll>();
  for (const roll of rolls) rollByDate.set(roll.rollDate, roll);

  const firstDate = dateKeyFrom(year, month, 1);
  const totalDays = daysInMonth(year, month);
  const leading = (weekdayOf(firstDate) + 6) % 7; // Monday-first grid
  const totalCells = Math.ceil((leading + totalDays) / 7) * 7;

  const cells: Array<CalendarCell | null> = [];
  for (let i = 0; i < leading; i += 1) cells.push(null);

  for (let day = 1; day <= totalDays; day += 1) {
    const date = dateKeyFrom(year, month, day);
    const roll = rollByDate.get(date) ?? null;
    const txn = roll ? (active.get(roll.id) ?? null) : null;
    let state: CalendarDayState;
    if (date > today) state = 'future';
    else if (txn) state = 'completed';
    else if (roll) state = date === today ? 'pending_today' : 'pending_past';
    else if (date === today) state = 'not_rolled';
    else if (firstActivityDate && date < firstActivityDate) state = 'no_activity';
    else state = 'missed';

    cells.push({ date, day, state, roll, txn, isToday: date === today });
  }

  while (cells.length < totalCells) cells.push(null);
  return { year, month, firstDate, cells };
}

export function summarizeMonth(cells: Array<CalendarCell | null>): MonthSummary {
  const summary: MonthSummary = { savedMinor: 0, completedDays: 0, pendingDays: 0, missedDays: 0, rolledDays: 0 };
  for (const cell of cells) {
    if (!cell) continue;
    if (cell.state === 'completed' && cell.txn) {
      summary.savedMinor += cell.txn.amountMinor;
      summary.completedDays += 1;
      summary.rolledDays += 1;
    } else if (cell.state === 'pending_today' || cell.state === 'pending_past') {
      summary.pendingDays += 1;
      summary.rolledDays += 1;
    } else if (cell.state === 'missed') {
      summary.missedDays += 1;
    }
  }
  return summary;
}

/** Earliest month the user can browse: the month they joined (or their earliest roll if older). */
export function earliestCalendarMonth(
  profile: Pick<Profile, 'createdAt' | 'timezone'>,
  rolls: DailyRoll[],
): string {
  let earliest = monthKeyOf(profileStartDate(profile));
  for (const roll of rolls) {
    const mk = monthKeyOf(roll.rollDate);
    if (mk < earliest) earliest = mk;
  }
  return earliest;
}

/* ── Audit trail ───────────────────────────────────────────────────────────── */

function sortAuditNewestFirst(logs: AuditLog[]): AuditLog[] {
  return [...logs].sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
    const an = Number(a.id);
    const bn = Number(b.id);
    if (Number.isFinite(an) && Number.isFinite(bn) && an !== bn) return bn - an;
    return a.id < b.id ? 1 : -1;
  });
}

export function auditTrailFor(logs: AuditLog[], transactionId: string): AuditLog[] {
  return sortAuditNewestFirst(logs.filter((log) => log.transactionId === transactionId));
}

/** Calendar date (roll_date) an audit event belongs to, read from its snapshots. */
function auditLogRollDate(log: AuditLog): string | null {
  return log.newValue?.rollDate ?? log.previousValue?.rollDate ?? null;
}

/**
 * Every audit event ever recorded for a calendar date, newest first. Keyed by
 * date rather than transaction so deleting a saving and confirming the same
 * day again keeps the whole lifecycle (create → edit → delete → re-confirm).
 */
export function auditTrailForDate(logs: AuditLog[], rollDate: string): AuditLog[] {
  return sortAuditNewestFirst(logs.filter((log) => auditLogRollDate(log) === rollDate));
}

/** Dates that have at least one audit entry. */
export function auditedRollDates(logs: AuditLog[]): Set<string> {
  const dates = new Set<string>();
  for (const log of logs) {
    const date = auditLogRollDate(log);
    if (date) dates.add(date);
  }
  return dates;
}

/** Month keys that contain at least one roll, newest first. */
export function monthsWithActivity(rolls: DailyRoll[]): string[] {
  const set = new Set<string>();
  for (const roll of rolls) set.add(monthKeyOf(roll.rollDate));
  return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
}

/** Convenience for "This month" label and prev/next month math in the calendar. */
export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  return { year: Math.floor(total / 12), month: (((total % 12) + 12) % 12) + 1 };
}

export function monthBounds(monthKey: string): { start: DateKey; end: DateKey } {
  const start = `${monthKey}-01`;
  return { start, end: addDays(addMonthsToDateKey(startOfMonth(start), 1), -1) };
}
