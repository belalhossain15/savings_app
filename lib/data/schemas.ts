import { z } from 'zod';
import {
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
