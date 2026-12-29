/**
 * Sync orchestration between the RollSave phone app and the laptop app.
 *
 * The laptop app runs a tiny HTTP server on the local Wi-Fi network (see
 * `desktop/main.cjs`). The phone sends its snapshot + the 6-digit pairing code;
 * the laptop merges both sides and replies with its merged snapshot; the phone
 * merges that reply into its own data. Nothing ever leaves the local network.
 */

import { getLocalRepository } from '@/lib/local/local-repository';
import { nowIso } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { syncPayloadSchema } from '@/lib/sync/schema';
import { buildSyncPayload, mergeSyncState, payloadToLocalState } from '@/lib/sync/merge';
import { loadSyncMeta, saveSyncMeta } from '@/lib/sync/meta';
import type {
  LocalSyncState,
  SyncPayload,
  SyncRequest,
  SyncSummary,
} from '@/types/sync';

export class SyncError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'SyncError';
    this.statusCode = statusCode;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Friendly device name shown on the other device ("Last synced with …"). */
export function getLocalDeviceName(): string {
  if (typeof window === 'undefined') return 'Device';
  const androidName = window.RollSaveAndroid?.getDeviceName?.();
  if (typeof androidName === 'string' && androidName.trim()) return androidName.trim().slice(0, 40);
  if (window.RollSaveDesktop?.isDesktop) return 'Laptop';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/android/i.test(ua)) return 'Android phone';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iPhone';
  return 'Browser';
}

/** Accept "192.168.0.5:47810", "http://192.168.0.5:47810/" etc. and return a clean origin. */
export function normalizeLaptopUrl(raw: string): string {
  let value = raw.trim();
  if (!value) return '';
  if (!/^https?:\/\//i.test(value)) value = `http://${value}`;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

/** Merge a snapshot received from another device into this device's data. */
async function applyRemoteSnapshot(
  remotePayload: SyncPayload,
  partnerName: string,
): Promise<{ summary: SyncSummary; merged: LocalSyncState; syncedAt: string }> {
  const repo = getLocalRepository();
  const local = repo.getSyncState();
  const meta = loadSyncMeta();
  const remote = payloadToLocalState(remotePayload, {
    theme: local.settings.theme,
    soundEnabled: local.settings.soundEnabled,
  });
  const result = mergeSyncState(local, remote, meta.base ?? null);
  repo.applySyncState(result.state);
  await useSavingsStore.getState().refresh();
  const syncedAt = nowIso();
  saveSyncMeta({
    base: result.base,
    lastSyncedAt: syncedAt,
    lastSummary: result.summary,
    lastPartnerName: partnerName,
  });
  return { summary: result.summary, merged: repo.getSyncState(), syncedAt };
}

/**
 * Handles a sync pushed by the phone while running inside the laptop app.
 * Returns the laptop's merged snapshot for the phone to apply.
 */
export async function handleIncomingSync(request: {
  deviceName?: unknown;
  snapshot?: unknown;
}): Promise<{ snapshot: SyncPayload; summary: SyncSummary }> {
  const parsed = syncPayloadSchema.safeParse(request?.snapshot);
  if (!parsed.success) {
    throw new SyncError(
      'The phone sent data RollSave could not read. Make sure both apps are updated.',
      400,
    );
  }
  const partnerName =
    typeof request.deviceName === 'string' && request.deviceName.trim()
      ? request.deviceName.trim().slice(0, 40)
      : 'Phone';
  const { summary, merged } = await applyRemoteSnapshot(parsed.data as SyncPayload, partnerName);
  return { snapshot: buildSyncPayload(merged, nowIso()), summary };
}

function statusMessage(status: number): string {
  if (status === 401) return 'Wrong pairing code. Check the code shown in RollSave on your laptop.';
  if (status === 404) return 'That address is not a RollSave laptop. Check the address shown on your laptop.';
  if (status === 429) return 'Too many wrong codes. Wait a minute and try again.';
  if (status === 503) return 'RollSave on your laptop is still starting. Wait a moment and try again.';
  if (status === 504) return 'RollSave on your laptop did not answer in time. Keep its window open and try again.';
  return 'Sync failed. Make sure both apps are open and on the same Wi-Fi, then try again.';
}

interface RawSyncResponse {
  status: number;
  body: string;
}

const BRIDGE_SYNC_TIMEOUT_MS = 25_000;

/**
 * Inside the Android app the page is served from an https:// origin, so the
 * WebView would block a plain http:// request to the laptop on the Wi-Fi.
 * Android's native bridge performs the POST instead (see MainActivity.java)
 * and calls back on `window.__rollsaveAndroidSyncCallback`.
 */
function postViaAndroidBridge(url: string, bodyJson: string): Promise<RawSyncResponse | null> {
  return new Promise((resolve) => {
    const bridge = window.RollSaveAndroid;
    if (!bridge?.syncRequest) {
      resolve(null);
      return;
    }
    const id = `sync-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    let settled = false;
    let timer = 0;
    const finish = (value: RawSyncResponse | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (window.__rollsaveAndroidSyncCallback === onCallback) {
        delete window.__rollsaveAndroidSyncCallback;
      }
      resolve(value);
    };
    const onCallback = (callbackId: string, resultJson: string) => {
      if (callbackId !== id) return;
      try {
        const parsed: unknown = JSON.parse(resultJson);
        if (
          isRecord(parsed) &&
          parsed.ok === true &&
          typeof parsed.status === 'number' &&
          typeof parsed.body === 'string'
        ) {
          finish({ status: parsed.status, body: parsed.body });
        } else {
          finish(null);
        }
      } catch {
        finish(null);
      }
    };
    timer = window.setTimeout(() => finish(null), BRIDGE_SYNC_TIMEOUT_MS);
    window.__rollsaveAndroidSyncCallback = onCallback;
    try {
      bridge.syncRequest(url, bodyJson, id);
    } catch {
      finish(null);
    }
  });
}

/**
 * Phone (or browser) side: send this device's snapshot to the laptop, merge the
 * laptop's merged snapshot back, and remember the address + code on success.
 */
export async function syncWithLaptop(input: {
  url: string;
  code: string;
}): Promise<{ summary: SyncSummary; partnerName: string }> {
  const url = normalizeLaptopUrl(input.url);
  if (!url) {
    throw new SyncError('Enter your laptop’s address, like http://192.168.0.5:47810.');
  }
  const code = input.code.trim();
  if (!/^\d{6}$/.test(code)) {
    throw new SyncError('Enter the 6-digit pairing code shown in RollSave on your laptop.');
  }

  const repo = getLocalRepository();
  const local = repo.getSyncState();
  const body: SyncRequest = {
    apiVersion: 1,
    code,
    deviceName: getLocalDeviceName(),
    snapshot: buildSyncPayload(local, nowIso()),
  };

  const bodyJson = JSON.stringify(body);
  const unreachable =
    'Couldn’t reach your laptop. Open RollSave on the laptop, check that both devices are on the same Wi-Fi, and try again.';
  let raw: RawSyncResponse | null = null;

  if (window.RollSaveAndroid?.syncRequest) {
    raw = await postViaAndroidBridge(`${url}/api/sync`, bodyJson);
    if (!raw) throw new SyncError(unreachable);
  } else {
    let response: Response;
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 20_000);
      try {
        response = await fetch(`${url}/api/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: bodyJson,
          signal: controller.signal,
          cache: 'no-store',
        });
      } finally {
        window.clearTimeout(timeout);
      }
    } catch {
      throw new SyncError(unreachable);
    }
    let text = '';
    try {
      text = await response.text();
    } catch {
      text = '';
    }
    raw = { status: response.status, body: text };
  }

  let data: unknown = null;
  try {
    data = raw.body ? JSON.parse(raw.body) : null;
  } catch {
    data = null;
  }

  if (raw.status < 200 || raw.status >= 300) {
    const message =
      isRecord(data) && typeof data.error === 'string' && data.error.trim()
        ? data.error
        : statusMessage(raw.status);
    throw new SyncError(message);
  }
  if (!isRecord(data) || data.ok !== true) {
    throw new SyncError('Your laptop sent an unexpected response. Make sure both apps are updated.');
  }
  const parsed = syncPayloadSchema.safeParse(data.snapshot);
  if (!parsed.success) {
    throw new SyncError('Your laptop sent data RollSave could not read. Make sure both apps are updated.');
  }
  const serverInfo = isRecord(data.server) ? data.server : {};
  const partnerName =
    typeof serverInfo.deviceName === 'string' && serverInfo.deviceName.trim()
      ? serverInfo.deviceName.trim().slice(0, 40)
      : 'Laptop';

  const { summary } = await applyRemoteSnapshot(parsed.data as SyncPayload, partnerName);
  saveSyncMeta({ laptop: { url, code } });
  return { summary, partnerName };
}

/** Human sentence for a sync result. */
export function describeSyncSummary(summary: SyncSummary): string {
  const challengeAdded = (summary.challengeRoundsAdded ?? 0) + (summary.challengeSavingsAdded ?? 0);
  const challengeUpdated = (summary.challengeRoundsUpdated ?? 0) + (summary.challengeSavingsUpdated ?? 0);
  const added = summary.rollsAdded + summary.savingsAdded + challengeAdded;
  const updated = summary.rollsUpdated + summary.savingsUpdated + challengeUpdated;
  if (added === 0 && updated === 0 && !summary.sharedUpdated) {
    return 'Everything is already in sync.';
  }
  const parts: string[] = [];
  if (summary.rollsAdded > 0) {
    parts.push(`${summary.rollsAdded} new ${summary.rollsAdded === 1 ? 'roll' : 'rolls'}`);
  }
  if (summary.savingsAdded > 0) {
    parts.push(`${summary.savingsAdded} new ${summary.savingsAdded === 1 ? 'saving' : 'savings'}`);
  }
  if ((summary.challengeSavingsAdded ?? 0) > 0) {
    parts.push(
      `${summary.challengeSavingsAdded} new 365 Challenge ${summary.challengeSavingsAdded === 1 ? 'saving' : 'savings'}`,
    );
  }
  if ((summary.challengeRoundsAdded ?? 0) > 0) {
    parts.push(
      `${summary.challengeRoundsAdded} new ${summary.challengeRoundsAdded === 1 ? 'challenge' : 'challenges'}`,
    );
  }
  if (summary.rollsUpdated + summary.savingsUpdated + challengeUpdated > 0) {
    parts.push(`${summary.rollsUpdated + summary.savingsUpdated + challengeUpdated} updated`);
  }
  if (summary.sharedUpdated) {
    parts.push('profile & settings');
  }
  return `Synced ${parts.join(', ')}.`;
}
