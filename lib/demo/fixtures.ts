/**
 * Demo fixtures for the Phase 2 UI preview ONLY.
 *
 * These records are deterministic sample data stored in this browser's
 * localStorage. They are never imported by the production repository and no
 * real user ever sees them. Dates are generated relative to "today" so the
 * dashboard, history, calendar and charts always look alive during review.
 */

import type { AuthUser } from '@/lib/auth/types';
import {
  CURRENCY_CODE,
  DEFAULT_MULTIPLIER_MINOR,
  DEFAULT_REMINDER_TIME,
  DEFAULT_TIMEZONE,
} from '@/lib/config';
import { addDays, nowIso } from '@/lib/savings/dates';
import { transactionSnapshot } from '@/lib/savings/snapshot';
import { DICE_VALUES, type AuditLog, type DailyRoll, type Profile, type SavingsTransaction, type UserSettings } from '@/types/domain';
import { hashString } from '@/lib/utils';

export interface DemoSeed {
  profile: Profile;
  settings: UserSettings;
  rolls: DailyRoll[];
  transactions: SavingsTransaction[];
  auditLogs: AuditLog[];
}

export const DEMO_HISTORY_DAYS = 326;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hex(rand: () => number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += Math.floor(rand() * 16).toString(16);
  return out;
}

function uuidFrom(rand: () => number): string {
  return `${hex(rand, 8)}-${hex(rand, 4)}-4${hex(rand, 3)}-8${hex(rand, 3)}-${hex(rand, 12)}`;
}

const EDIT_REASONS = ['Saved a little extra today.', 'Added my spare change.', 'Topped up the round-up.'];

/**
 * Build a realistic demo history for `user` as of `today` (a date key in `timezone`).
 * Today itself is intentionally left un-rolled so the reviewer can roll the dice.
 * Story baked into the last few days:
 *   −1…−4 completed (a 4-day current streak), −5 rolled but unconfirmed,
 *   −6 missed, and a 9-day streak about five weeks ago (best streak).
 */
export function createDemoSeed(user: AuthUser, today: string, timezone: string = DEFAULT_TIMEZONE): DemoSeed {
  const rand = mulberry32(hashString(`${user.id}:rollsave-demo-v1`));
  const joinedDate = addDays(today, -DEMO_HISTORY_DAYS);
  const now = nowIso();
  const multiplierMinor = DEFAULT_MULTIPLIER_MINOR;

  const rolls: DailyRoll[] = [];
  const transactions: SavingsTransaction[] = [];
  const auditLogs: AuditLog[] = [];
  let auditSeq = 1;

  const currentStreakOffsets = new Set([-1, -2, -3, -4]);
  const bestStreakOffsets = new Set(Array.from({ length: 9 }, (_, i) => -39 + i));

  for (let offset = -DEMO_HISTORY_DAYS; offset <= -1; offset += 1) {
    const date = addDays(today, offset);

    if (offset === -6) continue; // a missed day just before the pending roll
    const forced = currentStreakOffsets.has(offset) || bestStreakOffsets.has(offset);
    const rollChance = offset > -90 ? 0.96 : 0.92;
    if (!forced && rand() >= rollChance) continue;

    const dice = DICE_VALUES[Math.floor(rand() * 6)] ?? 1;
    const target = dice * multiplierMinor;
    const minute = Math.floor(rand() * 25);
    const rolledAt = `${date}T15:${String(30 + minute).padStart(2, '0')}:00.000Z`;
    const rollId = uuidFrom(rand);

    const roll: DailyRoll = {
      id: rollId,
      userId: user.id,
      rollDate: date,
      diceResult: dice,
      multiplierMinor,
      targetAmountMinor: target,
      status: 'pending',
      source: 'online',
      rolledAt,
      createdAt: rolledAt,
      updatedAt: rolledAt,
      syncState: 'synced',
    };
    rolls.push(roll);

    if (offset === -5) continue; // rolled, not confirmed yet

    const completeChance = offset > -90 ? 0.95 : 0.9;
    const completed = forced || rand() < completeChance;
    if (!completed) continue;

    const savedAt = `${date}T16:${String(5 + minute).padStart(2, '0')}:00.000Z`;
    const targetTxn: SavingsTransaction = {
      id: uuidFrom(rand),
      userId: user.id,
      dailyRollId: rollId,
      amountMinor: target,
      savedAt,
      createdAt: savedAt,
      updatedAt: savedAt,
      deletedAt: null,
      source: 'online',
      syncState: 'synced',
    };
    transactions.push(targetTxn);
    roll.status = 'completed';
    roll.updatedAt = savedAt;
    auditLogs.push({
      id: String(auditSeq++),
      userId: user.id,
      transactionId: targetTxn.id,
      action: 'created',
      previousValue: null,
      newValue: transactionSnapshot(roll, targetTxn),
      metadata: { source: 'online', late: false },
      createdAt: savedAt,
    });

    const extra = !forced && rand() < 0.055;
    if (extra) {
      const editedAt = `${date}T16:${String(35 + minute).padStart(2, '0')}:00.000Z`;
      const before = transactionSnapshot(roll, targetTxn);
      targetTxn.amountMinor = target + (rand() < 0.5 ? 1000 : 2000);
      targetTxn.updatedAt = editedAt;
      roll.updatedAt = editedAt;
      auditLogs.push({
        id: String(auditSeq++),
        userId: user.id,
        transactionId: targetTxn.id,
        action: 'edited',
        previousValue: before,
        newValue: transactionSnapshot(roll, targetTxn),
        metadata: { reason: EDIT_REASONS[Math.floor(rand() * EDIT_REASONS.length)] ?? null, source: 'online' },
        createdAt: editedAt,
      });
    }
  }

  const profile: Profile = {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    currency: CURRENCY_CODE,
    timezone,
    createdAt: `${joinedDate}T00:00:00.000Z`,
    updatedAt: now,
  };

  const settings: UserSettings = {
    userId: user.id,
    savingsMultiplierMinor: multiplierMinor,
    theme: 'system',
    soundEnabled: false,
    reminderEnabled: false,
    reminderTime: DEFAULT_REMINDER_TIME,
    secondaryReminderEnabled: false,
    secondaryReminderTime: null,
    reminderFrequency: 'daily',
    reminderDays: [0, 1, 2, 3, 4, 5, 6],
    updatedAt: now,
  };

  return { profile, settings, rolls, transactions, auditLogs };
}
