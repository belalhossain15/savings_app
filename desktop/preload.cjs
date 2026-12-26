'use strict';

/**
 * The only bridge between the RollSave web app and Electron's main process.
 * Everything is exposed under `window.RollSaveDesktop` (see types/sync.ts).
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('RollSaveDesktop', {
  isDesktop: true,
  platform: process.platform,

  getSyncInfo: () => ipcRenderer.invoke('sync:info'),
  rotateSyncCode: () => ipcRenderer.invoke('sync:rotate'),

  /**
   * Register the merge handler for sync requests arriving from the phone.
   * Returns an unsubscribe function.
   */
  onSyncRequest: (handler) => {
    if (typeof handler !== 'function') return () => undefined;
    const listener = async (_event, request) => {
      const id = request && request.id;
      try {
        const snapshot = await handler({
          deviceName: request ? request.deviceName : undefined,
          snapshot: request ? request.snapshot : undefined,
        });
        ipcRenderer.send('sync:response', { id, ok: true, snapshot });
      } catch (error) {
        ipcRenderer.send('sync:response', {
          id,
          ok: false,
          error: error && typeof error.message === 'string' ? error.message : 'Sync failed on the laptop app.',
        });
      }
    };
    ipcRenderer.on('sync:request', listener);
    return () => ipcRenderer.removeListener('sync:request', listener);
  },
});
