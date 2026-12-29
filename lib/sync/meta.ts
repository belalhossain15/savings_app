/**
 * Device-local sync bookkeeping stored in localStorage (never exported in backups).
 * Holds a random device id, the saved laptop address + pairing code on the phone,
 * the shared values as of the last sync, and the last sync summary.
 */

import { STORAGE_KEYS } from '@/lib/config';
import type { SyncBase, SyncMeta } from '@/types/sync';

const EMPTY_META: SyncMeta = { deviceId: '' };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeBase(value: unknown): SyncBase | undefined {
  if (!isRecord(value)) return undefined;
  if (!isRecord(value.profile) || !isRecord(value.settings)) return undefined;
  const profile = value.profile;
  const settings = value.settings;
  if (
    typeof profile.displayName !== 'string' ||
    typeof profile.timezone !== 'string' ||
    typeof profile.currency !== 'string' ||
    typeof settings.savingsMultiplierMinor !== 'number' ||
    typeof settings.reminderEnabled !== 'boolean' ||
    typeof settings.reminderTime !== 'string' ||
    typeof settings.secondaryReminderEnabled !== 'boolean' ||
    !(settings.secondaryReminderTime === null || typeof settings.secondaryReminderTime === 'string') ||
    typeof settings.reminderFrequency !== 'string' ||
    !Array.isArray(settings.reminderDays)
  ) {
    return undefined;
  }
  return {
    profile: {
      displayName: profile.displayName,
      timezone: profile.timezone,
      currency: profile.currency,
    },
    settings: {
      savingsMultiplierMinor: settings.savingsMultiplierMinor,
      reminderEnabled: settings.reminderEnabled,
      reminderTime: settings.reminderTime,
      secondaryReminderEnabled: settings.secondaryReminderEnabled,
      secondaryReminderTime: settings.secondaryReminderTime as string | null,
      reminderFrequency: settings.reminderFrequency as SyncBase['settings']['reminderFrequency'],
      reminderDays: settings.reminderDays.filter((day): day is number => typeof day === 'number'),
    },
  };
}

function readRaw(): SyncMeta {
  if (typeof window === 'undefined') return { ...EMPTY_META };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.sync);
    if (!raw) return { ...EMPTY_META };
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return { ...EMPTY_META };
    const meta: SyncMeta = {
      deviceId: typeof parsed.deviceId === 'string' ? parsed.deviceId : '',
    };
    if (
      isRecord(parsed.laptop) &&
      typeof parsed.laptop.url === 'string' &&
      typeof parsed.laptop.code === 'string'
    ) {
      meta.laptop = { url: parsed.laptop.url, code: parsed.laptop.code };
    }
    const base = sanitizeBase(parsed.base);
    if (base) meta.base = base;
    if (typeof parsed.lastSyncedAt === 'string') meta.lastSyncedAt = parsed.lastSyncedAt;
    if (typeof parsed.lastPartnerName === 'string') meta.lastPartnerName = parsed.lastPartnerName;
    if (isRecord(parsed.lastSummary)) {
      const s = parsed.lastSummary;
      const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
      meta.lastSummary = {
        rollsAdded: n(s.rollsAdded),
        rollsUpdated: n(s.rollsUpdated),
        savingsAdded: n(s.savingsAdded),
        savingsUpdated: n(s.savingsUpdated),
        challengeRoundsAdded: n(s.challengeRoundsAdded),
        challengeRoundsUpdated: n(s.challengeRoundsUpdated),
        challengeSavingsAdded: n(s.challengeSavingsAdded),
        challengeSavingsUpdated: n(s.challengeSavingsUpdated),
        sharedUpdated: s.sharedUpdated === true,
        conflicts: n(s.conflicts),
      };
    }
    return meta;
  } catch {
    return { ...EMPTY_META };
  }
}

function writeRaw(meta: SyncMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.sync, JSON.stringify(meta));
  } catch {
    // Sync meta is best-effort: the savings themselves stay safe in rollsave.data.v1.
  }
}

function newDeviceId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  return `device-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Broadcast a lightweight event so sync UI cards can refresh after a sync. */
export function notifySyncUpdated(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('rollsave:sync-updated'));
  } catch {
    // ignore
  }
}

export function loadSyncMeta(): SyncMeta {
  const meta = readRaw();
  if (!meta.deviceId) {
    meta.deviceId = newDeviceId();
    writeRaw(meta);
  }
  return meta;
}

/** Merge a partial update into the stored sync meta and notify listeners. */
export function saveSyncMeta(patch: Partial<SyncMeta>): SyncMeta {
  const next: SyncMeta = { ...loadSyncMeta(), ...patch };
  writeRaw(next);
  notifySyncUpdated();
  return next;
}

/**
 * Forget the last-sync base and history (used by "Clear all data"). The device
 * id and the saved laptop address/code stay so the user does not have to pair
 * again.
 */
export function clearSyncHistory(): SyncMeta {
  const current = loadSyncMeta();
  const next: SyncMeta = { deviceId: current.deviceId, ...(current.laptop ? { laptop: current.laptop } : {}) };
  writeRaw(next);
  notifySyncUpdated();
  return next;
}

/** Subscribe to sync-meta changes (same tab). Returns an unsubscribe function. */
export function subscribeSyncUpdated(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  window.addEventListener('rollsave:sync-updated', listener);
  return () => window.removeEventListener('rollsave:sync-updated', listener);
}
