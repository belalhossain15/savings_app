/**
 * Pure domain helpers for the 365-Day Challenge.
 *
 * Rules:
 *  - Each amount from ৳1 to ৳365 is saved exactly once, in whatever order the
 *    saver picks. All 365 amounts add up to ৳66,795.
 *  - Savings can be added whenever the saver wants, including several per
 *    calendar day. Missed days can still be filled later and are marked late.
 *  - Withdrawing a saving removes that amount from totals/progress and frees
 *    its number so the same amount can be saved again later.
 *  - The challenge starts on the day of its first saving and can only be
 *    restarted manually once all 365 amounts are done (old rounds are kept).
 *  - Only active (not deleted) entries count toward progress, totals or streaks.
 */

import { CHALLENGE_365_MAX_NUMBER, CHALLENGE_365_TOTAL_MINOR } from '@/lib/config';
import { addDays, eachDay, toDateKey, type DateKey } from '@/lib/savings/dates';
import { computeStreaks } from '@/lib/savings/engine';
import type {
  ChallengeAuditLog,
  ChallengeRound,
  ChallengeSaving,
} from '@/types/domain';

export const CHALLENGE_365_NUMBERS: readonly number[] = Array.from(
  { length: CHALLENGE_365_MAX_NUMBER },
  (_, index) => index + 1,
);

export const CHALLENGE_365_TOTAL_AMOUNT_MINOR = CHALLENGE_365_TOTAL_MINOR;

export function isChallengeSavingActive(saving: ChallengeSaving): boolean {
  return saving.deletedAt === null;
}

export function challengeAmountMinor(number: number): number {
  return number * 100;
}

export function activeChallengeSavings(
  savings: ChallengeSaving[],
  challengeId: string,
): ChallengeSaving[] {
  return savings.filter((saving) => saving.challengeId === challengeId && saving.deletedAt === null);
}

/** The one active round, if any. */
export function activeChallengeRound(challenges: ChallengeRound[]): ChallengeRound | null {
  return challenges.find((round) => round.status === 'active') ?? null;
}

/**
 * The round the user is currently working on: the active round, or (when all
 * 365 amounts are done) the most recently completed round. Archived rounds from
 * a sync conflict are only ever read-only history.
 */
export function currentChallengeRound(challenges: ChallengeRound[]): ChallengeRound | null {
  const active = activeChallengeRound(challenges);
  if (active) return active;
  const completed = challenges
    .filter((round) => round.status === 'completed')
    .sort((a, b) => {
      const aStamp = a.completedAt ?? a.updatedAt;
      const bStamp = b.completedAt ?? b.updatedAt;
      if (aStamp !== bStamp) return aStamp < bStamp ? 1 : -1;
      const aStart = a.startedAt;
      const bStart = b.startedAt;
      if (aStart !== bStart) return aStart < bStart ? 1 : -1;
      return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
    });
  return completed[0] ?? null;
}

/** Latest completed round even when a newer active round exists (for read-only history). */
export function latestCompletedChallenge(challenges: ChallengeRound[]): ChallengeRound | null {
  const completed = challenges
    .filter((round) => round.status === 'completed')
    .sort((a, b) => {
      const aStamp = a.completedAt ?? a.updatedAt;
      const bStamp = b.completedAt ?? b.updatedAt;
      if (aStamp !== bStamp) return aStamp < bStamp ? 1 : -1;
      return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
    });
  return completed[0] ?? null;
}

/** Corrections are only allowed on the current round (never older/archived rounds). */
export function isChallengeRoundEditable(challenges: ChallengeRound[], roundId: string): boolean {
  const current = currentChallengeRound(challenges);
  return current?.id === roundId && current.status !== 'archived';
}

export function savedChallengeNumbers(savings: ChallengeSaving[], challengeId: string): Set<number> {
  const numbers = new Set<number>();
  for (const saving of savings) {
    if (saving.challengeId === challengeId && saving.deletedAt === null) numbers.add(saving.number);
  }
  return numbers;
}

/** Calendar dates that have at least one active saving in a round. */
export function savedChallengeDates(savings: ChallengeSaving[], challengeId: string): Set<DateKey> {
  const dates = new Set<DateKey>();
  for (const saving of savings) {
    if (saving.challengeId === challengeId && saving.deletedAt === null) dates.add(saving.savedDate);
  }
  return dates;
}

/** Dates from the round's start through yesterday with no saving (newest first). */
export function missedChallengeDates(
  round: ChallengeRound,
  savings: ChallengeSaving[],
  today: DateKey,
): DateKey[] {
  if (round.status !== 'active') return [];
  const yesterday = addDays(today, -1);
  if (round.startDate > yesterday) return [];
  const savedDates = savedChallengeDates(savings, round.id);
  const missed: DateKey[] = [];
  for (const date of eachDay(round.startDate, yesterday)) {
    if (!savedDates.has(date)) missed.push(date);
  }
  return missed.reverse();
}

export interface ChallengeProgress {
  round: ChallengeRound;
  activeCount: number;
  totalCount: number;
  savedMinor: number;
  totalMinor: number;
  remainingMinor: number;
  percent: number;
  savedNumbers: Set<number>;
  /** First active entry dated today (kept for older callers); see todayEntries for all of them. */
  todayEntry: ChallengeSaving | null;
  /** Every active saving dated today (there is no per-day limit). */
  todayEntries: ChallengeSaving[];
  todaySavedMinor: number;
  missedDates: DateKey[];
  currentStreak: number;
  bestStreak: number;
  canAddToday: boolean;
  canAdd: boolean;
  /** Dates that may receive a new saving right now (today first, then missed days). */
  availableDates: DateKey[];
  elapsedDays: number;
  isComplete: boolean;
}

export function getChallengeProgress(
  round: ChallengeRound,
  savings: ChallengeSaving[],
  today: DateKey,
): ChallengeProgress {
  const entries = activeChallengeSavings(savings, round.id);
  const savedNumbers = new Set(entries.map((entry) => entry.number));
  const savedMinor = entries.reduce((sum, entry) => sum + entry.amountMinor, 0);
  const todayEntries = entries.filter((entry) => entry.savedDate === today);
  const todayEntry = todayEntries[0] ?? null;
  const todaySavedMinor = todayEntries.reduce((sum, entry) => sum + entry.amountMinor, 0);
  const missedDates = missedChallengeDates(round, savings, today);
  const { currentStreak, bestStreak } = computeStreaks(entries.map((entry) => entry.savedDate), today);
  const activeCount = entries.length;
  const remainingCount = Math.max(0, CHALLENGE_365_MAX_NUMBER - activeCount);
  const canAddToday =
    round.status === 'active' && remainingCount > 0 && today >= round.startDate;
  const canAdd = round.status === 'active' && remainingCount > 0 && (canAddToday || missedDates.length > 0);
  const availableDates: DateKey[] = [];
  if (canAddToday) availableDates.push(today);
  for (const date of missedDates) availableDates.push(date);

  return {
    round,
    activeCount,
    totalCount: CHALLENGE_365_MAX_NUMBER,
    savedMinor,
    totalMinor: CHALLENGE_365_TOTAL_MINOR,
    remainingMinor: Math.max(0, CHALLENGE_365_TOTAL_MINOR - savedMinor),
    percent: Math.round((activeCount / CHALLENGE_365_MAX_NUMBER) * 100),
    savedNumbers,
    todayEntry,
    todayEntries,
    todaySavedMinor,
    missedDates,
    currentStreak,
    bestStreak,
    canAddToday,
    canAdd,
    availableDates,
    elapsedDays: Math.max(0, businessDayDiff(today, round.startDate)),
    isComplete: round.status === 'completed' || activeCount >= CHALLENGE_365_MAX_NUMBER,
  };
}

/** Inclusive day count from start date through today (1 on the start day). */
function businessDayDiff(today: DateKey, startDate: DateKey): number {
  if (today < startDate) return 0;
  const ms = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`);
  return Math.round(ms / 86_400_000) + 1;
}

/** True when a saving was entered for an earlier calendar day than when it was confirmed. */
export function isLateChallengeSaving(saving: ChallengeSaving, timeZone: string): boolean {
  const createdAtDate = toDateKey(new Date(saving.createdAt), timeZone);
  return saving.savedDate < createdAtDate;
}

/**
 * Whether a saving counts as a late catch-up. Prefers the late flag recorded in
 * its audit trail (set when it was confirmed or corrected), falling back to the
 * confirmation date for records without audit metadata (e.g. older synced data).
 */
export function isChallengeSavingLate(
  saving: ChallengeSaving,
  logs: ChallengeAuditLog[],
  timeZone: string,
): boolean {
  const latest = challengeAuditTrailFor(logs, saving.id).find(
    (log) => log.action !== 'deleted' && typeof log.metadata.late === 'boolean',
  );
  if (latest && typeof latest.metadata.late === 'boolean') return latest.metadata.late;
  return isLateChallengeSaving(saving, timeZone);
}

/** Active entries for a round, newest calendar date first (then highest amount first). */
export function sortChallengeEntries(savings: ChallengeSaving[], challengeId: string): ChallengeSaving[] {
  return activeChallengeSavings(savings, challengeId).sort((a, b) => {
    if (a.savedDate !== b.savedDate) return a.savedDate < b.savedDate ? 1 : -1;
    if (a.number !== b.number) return b.number - a.number;
    return a.id < b.id ? 1 : -1;
  });
}

/** All rounds for a history list: newest started first. */
export function sortChallengeRounds(challenges: ChallengeRound[]): ChallengeRound[] {
  return [...challenges].sort((a, b) => {
    if (a.startedAt !== b.startedAt) return a.startedAt < b.startedAt ? 1 : -1;
    return a.id < b.id ? 1 : -1;
  });
}

function sortAuditNewestFirst(logs: ChallengeAuditLog[]): ChallengeAuditLog[] {
  return [...logs].sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
    const an = Number(a.id);
    const bn = Number(b.id);
    if (Number.isFinite(an) && Number.isFinite(bn) && an !== bn) return bn - an;
    return a.id < b.id ? 1 : -1;
  });
}

export function challengeAuditTrailFor(logs: ChallengeAuditLog[], savingId: string): ChallengeAuditLog[] {
  return sortAuditNewestFirst(logs.filter((log) => log.savingId === savingId));
}

export function latestChallengeAuditTimestamp(logs: ChallengeAuditLog[]): string | null {
  let latest: string | null = null;
  for (const log of logs) {
    if (!latest || log.createdAt > latest) latest = log.createdAt;
  }
  return latest;
}
