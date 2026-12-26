import type { DesktopBridge } from '@/types/sync';

/** Native bridge exposed by the Android WebView wrapper (see `android/`). */
export interface AndroidBridge {
  /** Write an exported CSV/JSON file into Downloads/RollSave. */
  saveFile(filename: string, mimeType: string, base64Content: string): void;
  /** Device model name, used when syncing with the laptop. */
  getDeviceName?: () => string;
  /**
   * POST JSON to the laptop over local Wi-Fi from native code. Calls
   * `window.__rollsaveAndroidSyncCallback(callbackId, json)` with
   * `{ ok: true, status, body }` or `{ ok: false, error }`.
   */
  syncRequest?: (url: string, bodyJson: string, callbackId: string) => void;
}

declare global {
  interface Window {
    RollSaveAndroid?: AndroidBridge;
    RollSaveDesktop?: DesktopBridge;
    __rollsaveAndroidSyncCallback?: (callbackId: string, resultJson: string) => void;
  }
}

export {};
