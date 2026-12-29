import { z } from 'zod';
import {
  CHALLENGE_365_MAX_NUMBER,
  MAX_IMPORT_CHALLENGE_ROUNDS,
  MAX_IMPORT_CHALLENGE_SAVINGS,
  MAX_IMPORT_ROLLS,
  MAX_IMPORT_TRANSACTIONS,
  MAX_MULTIPLIER_MINOR,
  MAX_TXN_MINOR,
  MIN_MULTIPLIER_MINOR,
  MIN_TXN_MINOR,
} from '@/lib/config';
import { isValidDateKey } from '@/lib/savings/dates';
import { isDiceValue } from '@/lib/savings/dice';

export const dateKeySchema = z.string().refine(isValidDateKey, { message: 'Invalid date (expected YYYY-MM-DD)' });
export const isoTimestampSchema = z
  .string()
  .min(10)
  .max(40)
  .refine((value) => !Number.isNaN(Date.parse(value)), { message: 'Invalid timestamp' });
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid time (expected HH:MM)');

export const exportRollSchema = z
  .object({
    id: z.string().min(1).max(64),
    rollDate: dateKeySchema,
    diceResult: z.number().int().refine(isDiceValue, { message: 'Dice result must be between 1 and 6' }),
    multiplierMinor: z.number().int().min(MIN_MULTIPLIER_MINOR).max(MAX_MULTIPLIER_MINOR),
    targetAmountMinor: z.number().int().positive(),
    status: z.enum(['pending', 'completed']),
    source: z.enum(['online', 'offline_sync', 'import']).optional(),
    rolledAt: isoTimestampSchema,
    createdAt: isoTimestampSchema.optional(),
  })
  .superRefine((roll, ctx) => {
    if (roll.targetAmountMinor !== roll.diceResult * roll.multiplierMinor) {
      ctx.addIssue({
        code: 'custom',
        path: ['targetAmountMinor'],
        message: 'Target must equal dice result × multiplier',
      });
    }
  });

export const exportTransactionSchema = z.object({
  id: z.string().min(1).max(64),
  rollId: z.string().min(1).max(64),
  amountMinor: z.number().int().min(MIN_TXN_MINOR).max(MAX_TXN_MINOR),
  savedAt: isoTimestampSchema,
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema.optional(),
  deletedAt: isoTimestampSchema.nullable().optional(),
});

export const exportChallengeRoundSchema = z.object({
  id: z.string().min(1).max(64),
  startDate: dateKeySchema,
  status: z.enum(['active', 'completed', 'archived']),
  startedAt: isoTimestampSchema,
  completedAt: isoTimestampSchema.nullable(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});

export const exportChallengeSavingSchema = z
  .object({
    id: z.string().min(1).max(64),
    challengeId: z.string().min(1).max(64),
    number: z.number().int().min(1).max(CHALLENGE_365_MAX_NUMBER),
    amountMinor: z.number().int().min(100).max(CHALLENGE_365_MAX_NUMBER * 100),
    savedDate: dateKeySchema,
    savedAt: isoTimestampSchema,
    createdAt: isoTimestampSchema,
    updatedAt: isoTimestampSchema,
    deletedAt: isoTimestampSchema.nullable(),
  })
  .superRefine((saving, ctx) => {
    if (saving.amountMinor !== saving.number * 100) {
      ctx.addIssue({
        code: 'custom',
        path: ['amountMinor'],
        message: 'Challenge amount must equal the chosen number × ৳1',
      });
    }
  });

export const exportPayloadSchema = z
  .object({
    schemaVersion: z.literal(1),
    app: z.literal('RollSave'),
    exportedAt: isoTimestampSchema,
    profile: z
      .object({
        displayName: z.string().max(60),
        timezone: z.string().min(1).max(64),
        currency: z.string().min(1).max(8),
      })
      .optional(),
    settings: z
      .object({
        savingsMultiplierMinor: z.number().int().min(MIN_MULTIPLIER_MINOR).max(MAX_MULTIPLIER_MINOR),
        theme: z.enum(['light', 'dark', 'system']),
        reminderEnabled: z.boolean(),
        reminderTime: timeSchema,
        secondaryReminderEnabled: z.boolean(),
        secondaryReminderTime: timeSchema.nullable(),
        reminderFrequency: z.enum(['daily', 'weekdays', 'weekends', 'custom']),
        reminderDays: z.array(z.number().int().min(0).max(6)).max(7),
      })
      .optional(),
    rolls: z.array(exportRollSchema).max(MAX_IMPORT_ROLLS),
    transactions: z.array(exportTransactionSchema).max(MAX_IMPORT_TRANSACTIONS),
    challenges: z.array(exportChallengeRoundSchema).max(MAX_IMPORT_CHALLENGE_ROUNDS).optional(),
    challengeSavings: z.array(exportChallengeSavingSchema).max(MAX_IMPORT_CHALLENGE_SAVINGS).optional(),
  })
  .superRefine((payload, ctx) => {
    const rollIds = new Set<string>();
    const rollDates = new Set<string>();
    for (const roll of payload.rolls) {
      if (rollIds.has(roll.id)) {
        ctx.addIssue({ code: 'custom', path: ['rolls'], message: `Duplicate roll id: ${roll.id}` });
      }
      if (rollDates.has(roll.rollDate)) {
        ctx.addIssue({ code: 'custom', path: ['rolls'], message: `More than one roll for ${roll.rollDate}` });
      }
      rollIds.add(roll.id);
      rollDates.add(roll.rollDate);
    }
    const txnIds = new Set<string>();
    for (const txn of payload.transactions) {
      if (txnIds.has(txn.id)) {
        ctx.addIssue({ code: 'custom', path: ['transactions'], message: `Duplicate transaction id: ${txn.id}` });
      }
      txnIds.add(txn.id);
      if (!rollIds.has(txn.rollId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['transactions'],
          message: `Transaction ${txn.id} references a roll that is not in the file`,
        });
      }
    }

    const challengeById = new Map<string, { startDate: string }>();
    for (const round of payload.challenges ?? []) {
      if (challengeById.has(round.id)) {
        ctx.addIssue({ code: 'custom', path: ['challenges'], message: `Duplicate challenge id: ${round.id}` });
      }
      challengeById.set(round.id, round);
    }
    const challengeSavingIds = new Set<string>();
    const activeNumbers = new Map<string, Set<number>>();
    const activeDates = new Map<string, Set<string>>();
    for (const saving of payload.challengeSavings ?? []) {
      if (challengeSavingIds.has(saving.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['challengeSavings'],
          message: `Duplicate challenge saving id: ${saving.id}`,
        });
      }
      challengeSavingIds.add(saving.id);
      const round = challengeById.get(saving.challengeId);
      if (!round) {
        ctx.addIssue({
          code: 'custom',
          path: ['challengeSavings'],
          message: `Challenge saving ${saving.id} references a challenge that is not in the file`,
        });
        continue;
      }
      if (saving.savedDate < round.startDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['challengeSavings'],
          message: `Challenge saving ${saving.id} is dated before its challenge started`,
        });
      }
      if (saving.deletedAt !== null) continue;
      const numbers = activeNumbers.get(saving.challengeId) ?? new Set<number>();
      if (numbers.has(saving.number)) {
        ctx.addIssue({
          code: 'custom',
          path: ['challengeSavings'],
          message: `৳${saving.number} is saved more than once in challenge ${saving.challengeId}`,
        });
      }
      numbers.add(saving.number);
      activeNumbers.set(saving.challengeId, numbers);
      const dates = activeDates.get(saving.challengeId) ?? new Set<string>();
      if (dates.has(saving.savedDate)) {
        ctx.addIssue({
          code: 'custom',
          path: ['challengeSavings'],
          message: `Challenge ${saving.challengeId} has more than one saving on ${saving.savedDate}`,
        });
      }
      dates.add(saving.savedDate);
      activeDates.set(saving.challengeId, dates);
    }
  });

export type ParsedExportPayload = z.infer<typeof exportPayloadSchema>;

/** Runtime validation for settings updates coming from form controls (defence in depth). */
export const settingsPatchSchema = z.object({
  savingsMultiplierMinor: z.number().int().min(MIN_MULTIPLIER_MINOR).max(MAX_MULTIPLIER_MINOR).optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
  soundEnabled: z.boolean().optional(),
  reminderEnabled: z.boolean().optional(),
  reminderTime: timeSchema.optional(),
  secondaryReminderEnabled: z.boolean().optional(),
  secondaryReminderTime: timeSchema.nullable().optional(),
  reminderFrequency: z.enum(['daily', 'weekdays', 'weekends', 'custom']).optional(),
  reminderDays: z
    .array(z.number().int().min(0).max(6))
    .min(1)
    .max(7)
    .refine((days) => new Set(days).size === days.length, { message: 'Reminder days must be unique' })
    .optional(),
});

export const profilePatchSchema = z.object({
  displayName: z.string().trim().min(1, 'Name cannot be empty').max(60, 'Name must be 60 characters or fewer').optional(),
  timezone: z
    .string()
    .min(1)
    .max(64)
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, 'Unknown timezone')
    .optional(),
});
