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
import { dateKeySchema, isoTimestampSchema, timeSchema } from '@/lib/data/schemas';
import { isDiceValue } from '@/lib/savings/dice';

export const MAX_SYNC_AUDIT_LOGS = 50_000;

const diceSchema = z.number().int().refine(isDiceValue, { message: 'Dice result must be between 1 and 6' });

const syncRollSchema = z
  .object({
    id: z.string().min(1).max(64),
    userId: z.string().max(64).optional(),
    rollDate: dateKeySchema,
    diceResult: diceSchema,
    multiplierMinor: z.number().int().min(MIN_MULTIPLIER_MINOR).max(MAX_MULTIPLIER_MINOR),
    targetAmountMinor: z.number().int().positive(),
    status: z.enum(['pending', 'completed']),
    source: z.enum(['online', 'offline_sync', 'import']),
    rolledAt: isoTimestampSchema,
    createdAt: isoTimestampSchema,
    updatedAt: isoTimestampSchema,
    syncState: z.enum(['synced', 'pending', 'failed']).optional(),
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

const syncTransactionSchema = z.object({
  id: z.string().min(1).max(64),
  userId: z.string().max(64).optional(),
  dailyRollId: z.string().min(1).max(64),
  amountMinor: z.number().int().min(MIN_TXN_MINOR).max(MAX_TXN_MINOR),
  savedAt: isoTimestampSchema,
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  deletedAt: isoTimestampSchema.nullable(),
  source: z.enum(['online', 'offline_sync', 'import']).optional(),
  syncState: z.enum(['synced', 'pending', 'failed']).optional(),
});

const snapshotSchema = z.object({
  rollDate: dateKeySchema,
  diceResult: diceSchema,
  targetAmountMinor: z.number().int().positive(),
  amountMinor: z.number().int().min(MIN_TXN_MINOR).max(MAX_TXN_MINOR),
  savedAt: isoTimestampSchema,
  deletedAt: isoTimestampSchema.nullable(),
});

const syncAuditLogSchema = z.object({
  id: z.string().min(1).max(64),
  userId: z.string().max(64).optional(),
  transactionId: z.string().min(1).max(64),
  action: z.enum(['created', 'edited', 'deleted']),
  previousValue: snapshotSchema.nullable(),
  newValue: snapshotSchema.nullable(),
  metadata: z.object({
    reason: z.string().max(200).nullable().optional(),
    source: z.enum(['online', 'offline_sync', 'import']).optional(),
    late: z.boolean().optional(),
  }),
  createdAt: isoTimestampSchema,
});

const syncChallengeRoundSchema = z.object({
  id: z.string().min(1).max(64),
  userId: z.string().max(64).optional(),
  startDate: dateKeySchema,
  status: z.enum(['active', 'completed', 'archived']),
  startedAt: isoTimestampSchema,
  completedAt: isoTimestampSchema.nullable(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});

const syncChallengeSavingSchema = z
  .object({
    id: z.string().min(1).max(64),
    userId: z.string().max(64).optional(),
    challengeId: z.string().min(1).max(64),
    number: z.number().int().min(1).max(CHALLENGE_365_MAX_NUMBER),
    amountMinor: z.number().int().min(100).max(CHALLENGE_365_MAX_NUMBER * 100),
    savedDate: dateKeySchema,
    savedAt: isoTimestampSchema,
    createdAt: isoTimestampSchema,
    updatedAt: isoTimestampSchema,
    deletedAt: isoTimestampSchema.nullable(),
    source: z.enum(['online', 'offline_sync', 'import']).optional(),
    syncState: z.enum(['synced', 'pending', 'failed']).optional(),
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

const challengeSnapshotSchema = z.object({
  number: z.number().int().min(1).max(CHALLENGE_365_MAX_NUMBER),
  amountMinor: z.number().int().min(100).max(CHALLENGE_365_MAX_NUMBER * 100),
  savedDate: dateKeySchema,
  savedAt: isoTimestampSchema,
  deletedAt: isoTimestampSchema.nullable(),
});

const syncChallengeAuditLogSchema = z.object({
  id: z.string().min(1).max(64),
  userId: z.string().max(64).optional(),
  challengeId: z.string().min(1).max(64),
  savingId: z.string().min(1).max(64),
  action: z.enum(['created', 'edited', 'deleted']),
  previousValue: challengeSnapshotSchema.nullable(),
  newValue: challengeSnapshotSchema.nullable(),
  metadata: z.object({
    reason: z.string().max(200).nullable().optional(),
    source: z.enum(['online', 'offline_sync', 'import']).optional(),
    late: z.boolean().optional(),
  }),
  createdAt: isoTimestampSchema,
});

/** Validates a sync snapshot coming from another device (phone or laptop). */
export const syncPayloadSchema = z.object({
  schemaVersion: z.literal(1),
  app: z.literal('RollSave'),
  exportedAt: isoTimestampSchema,
  profile: z.object({
    displayName: z.string().max(60),
    timezone: z.string().min(1).max(64),
    currency: z.string().min(1).max(8),
    createdAt: isoTimestampSchema,
    updatedAt: isoTimestampSchema,
  }),
  settings: z.object({
    savingsMultiplierMinor: z.number().int().min(MIN_MULTIPLIER_MINOR).max(MAX_MULTIPLIER_MINOR),
    reminderEnabled: z.boolean(),
    reminderTime: timeSchema,
    secondaryReminderEnabled: z.boolean(),
    secondaryReminderTime: timeSchema.nullable(),
    reminderFrequency: z.enum(['daily', 'weekdays', 'weekends', 'custom']),
    reminderDays: z.array(z.number().int().min(0).max(6)).max(7),
    updatedAt: isoTimestampSchema,
  }),
  rolls: z.array(syncRollSchema).max(MAX_IMPORT_ROLLS),
  transactions: z.array(syncTransactionSchema).max(MAX_IMPORT_TRANSACTIONS),
  auditLogs: z.array(syncAuditLogSchema).max(MAX_SYNC_AUDIT_LOGS),
  // Optional so older v1.1 devices can still sync their dice data.
  challenges: z.array(syncChallengeRoundSchema).max(MAX_IMPORT_CHALLENGE_ROUNDS).optional(),
  challengeSavings: z.array(syncChallengeSavingSchema).max(MAX_IMPORT_CHALLENGE_SAVINGS).optional(),
  challengeAuditLogs: z.array(syncChallengeAuditLogSchema).max(MAX_SYNC_AUDIT_LOGS).optional(),
});

export type SyncPayloadInput = z.infer<typeof syncPayloadSchema>;
