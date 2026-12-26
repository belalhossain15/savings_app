'use strict';

/**
 * RollSave desktop shell (Electron).
 *
 * - Serves the static Next.js export from `desktop/app` on the stable custom
 *   origin `app://rollsave` (so localStorage keeps working across launches).
 * - Optionally syncs with the RollSave Android app over the local Wi-Fi:
 *   it runs a tiny HTTP server (default port 47810) that accepts a snapshot
 *   from the phone when the 6-digit pairing code matches, forwards it to the
 *   renderer for validation + merging, and returns the merged snapshot.
 * - Nothing ever talks to the internet.
 */

const { app, BrowserWindow, Menu, ipcMain, nativeTheme, protocol, session, shell } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const APP_SCHEME = 'app';
const APP_HOST = 'rollsave';
const APP_ROOT = path.join(__dirname, 'app');
const SYNC_PORT_START = 47810;
const SYNC_PORT_TRIES = 10;
const MAX_BODY_BYTES = 32 * 1024 * 1024;
const RENDERER_TIMEOUT_MS = 20_000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_FAILURES = 12;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);

/* ── window state ────────────────────────────────────────────────────────── */

let mainWindow = null;
let rendererReady = false;

/* ── sync server state ───────────────────────────────────────────────────── */

let syncServer = null;
let syncPort = SYNC_PORT_START;
let syncServerError = null;
let pairingCode = '';
let laptopDeviceName = 'Laptop';
let codeFilePath = '';
let rendererRequestSeq = 0;

/** Pending phone sync requests waiting for the renderer to merge them. */
const pendingRendererRequests = new Map();
/** Failed pairing attempts per IP, to slow down guessing. */
const failedAttempts = new Map();

/* ── static app files on app://rollsave ──────────────────────────────────── */

function registerAppProtocol() {
  protocol.handle(APP_SCHEME, async (request) => {
    try {
      const url = new URL(request.url);
      if (url.host !== APP_HOST) {
        return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      }
      let relative = decodeURIComponent(url.pathname);
      if (!relative || relative === '/') relative = '/index.html';
      const normalized = path.posix.normalize(relative).replace(/^\/+/, '');
      if (!normalized || normalized.startsWith('..') || normalized.includes('\0')) {
        return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      }
      let filePath = path.join(APP_ROOT, normalized);
      if (filePath !== APP_ROOT && !filePath.startsWith(APP_ROOT + path.sep)) {
        return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      }
      let stat = await fsp.stat(filePath).catch(() => null);
      if (stat && stat.isDirectory()) {
        filePath = path.join(filePath, 'index.html');
        stat = await fsp.stat(filePath).catch(() => null);
      }
      if (!stat || !stat.isFile()) {
        const htmlPath = `${filePath}.html`;
        const htmlStat = await fsp.stat(htmlPath).catch(() => null);
        if (htmlStat && htmlStat.isFile()) {
          filePath = htmlPath;
          stat = htmlStat;
        }
      }
      if (!stat || !stat.isFile()) {
        const notFound = await fsp.readFile(path.join(APP_ROOT, '404.html')).catch(() => null);
        if (notFound) {
          return new Response(notFound, {
            status: 404,
            headers: { 'content-type': 'text/html; charset=utf-8' },
          });
        }
        return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      }
      const data = await fsp.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      return new Response(data, {
        status: 200,
        headers: {
          'content-type': MIME_TYPES[ext] || 'application/octet-stream',
          'cache-control': 'no-store',
        },
      });
    } catch {
      return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
  });
}

/* ── browser window ──────────────────────────────────────────────────────── */

function createWindow() {
  const isDark = nativeTheme.shouldUseDarkColors;
  const iconPath = path.join(__dirname, 'assets', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 380,
    minHeight: 600,
    show: false,
    title: 'RollSave',
    backgroundColor: isDark ? '#0f120d' : '#f5f2ea',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    rendererReady = false;
    rejectPendingRendererRequests('RollSave was closed before the sync finished.');
  });

  mainWindow.webContents.on('did-finish-load', () => {
    rendererReady = true;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(`${APP_SCHEME}://${APP_HOST}/`)) return;
    event.preventDefault();
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
  });

  void mainWindow.loadURL(`${APP_SCHEME}://${APP_HOST}/`);
}

/** Save CSV/JSON exports into Downloads/RollSave, matching the Android app. */
function configureDownloads() {
  session.defaultSession.on('will-download', (_event, item) => {
    try {
      const rawName = item.getFilename() || 'rollsave-export';
      const safeName = path.basename(rawName).replace(/[\\/:*?"<>|]/g, '_');
      const folder = path.join(app.getPath('downloads'), 'RollSave');
      fs.mkdirSync(folder, { recursive: true });
      let target = path.join(folder, safeName);
      if (fs.existsSync(target)) {
        const ext = path.extname(safeName);
        const stem = safeName.slice(0, safeName.length - ext.length);
        target = path.join(folder, `${stem}-${Date.now()}${ext}`);
      }
      item.setSavePath(target);
    } catch {
      // Fall back to Electron's default download behaviour.
    }
  });
}

/* ── pairing code ────────────────────────────────────────────────────────── */

function generatePairingCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

function loadOrCreatePairingCode() {
  try {
    const raw = JSON.parse(fs.readFileSync(codeFilePath, 'utf8'));
    if (raw && typeof raw.code === 'string' && /^\d{6}$/.test(raw.code)) return raw.code;
  } catch {
    // First run or unreadable file: create a fresh code below.
  }
  return generatePairingCode();
}

function savePairingCode(code) {
  try {
    fs.mkdirSync(path.dirname(codeFilePath), { recursive: true });
    fs.writeFileSync(codeFilePath, JSON.stringify({ code }), { encoding: 'utf8', mode: 0o600 });
  } catch {
    // The current code still works for this session.
  }
}

function codeMatches(input) {
  if (typeof input !== 'string') return false;
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(pairingCode, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/* ── sync request forwarding to the renderer ─────────────────────────────── */

function requestRendererMerge(payload) {
  return new Promise((resolve, reject) => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      reject(new Error('RollSave on your laptop is not open.'));
      return;
    }
    const id = ++rendererRequestSeq;
    const timer = setTimeout(() => {
      pendingRendererRequests.delete(id);
      const error = new Error('RollSave on your laptop did not answer in time. Keep its window open and try again.');
      error.code = 'RENDERER_TIMEOUT';
      reject(error);
    }, RENDERER_TIMEOUT_MS);
    pendingRendererRequests.set(id, { resolve, reject, timer });
    mainWindow.webContents.send('sync:request', {
      id,
      deviceName: payload.deviceName,
      snapshot: payload.snapshot,
    });
  });
}

function rejectPendingRendererRequests(message) {
  for (const [id, pending] of pendingRendererRequests) {
    clearTimeout(pending.timer);
    pendingRendererRequests.delete(id);
    pending.reject(new Error(message));
  }
}

function handleRendererResponse(message) {
  if (!message || typeof message.id !== 'number') return;
  const pending = pendingRendererRequests.get(message.id);
  if (!pending) return;
  pendingRendererRequests.delete(message.id);
  clearTimeout(pending.timer);
  if (message.ok && message.snapshot && typeof message.snapshot === 'object') {
    pending.resolve(message.snapshot);
  } else {
    pending.reject(
      new Error(
        typeof message.error === 'string' && message.error.trim()
          ? message.error
          : 'Sync failed on the laptop app.',
      ),
    );
  }
}

/* ── LAN HTTP server ─────────────────────────────────────────────────────── */

function isRateLimited(ip) {
  const entry = failedAttempts.get(ip);
  if (!entry) return false;
  if (Date.now() - entry.firstAt > RATE_WINDOW_MS) {
    failedAttempts.delete(ip);
    return false;
  }
  return entry.count >= RATE_MAX_FAILURES;
}

function recordFailure(ip) {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now - entry.firstAt > RATE_WINDOW_MS) {
    failedAttempts.set(ip, { count: 1, firstAt: now });
  } else {
    entry.count += 1;
  }
  if (failedAttempts.size > 200) {
    for (const [key, value] of failedAttempts) {
      if (now - value.firstAt > RATE_WINDOW_MS) failedAttempts.delete(key);
    }
  }
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Private-Network': 'true',
    'Access-Control-Max-Age': '600',
    'Cache-Control': 'no-store',
  };
}

function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(status, {
    ...corsHeaders(),
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
  });
  res.end(body);
}

function sendEmpty(res, status) {
  res.writeHead(status, { ...corsHeaders(), 'Content-Length': 0 });
  res.end();
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        reject(Object.assign(new Error('Request body too large'), { statusCode: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!tooLarge) resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', (error) => {
      if (!tooLarge) reject(error);
    });
  });
}

async function handleHttp(req, res) {
  const remoteAddress = req.socket.remoteAddress || 'unknown';
  try {
    if (req.method === 'OPTIONS') {
      sendEmpty(res, 204);
      return;
    }

    const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (req.method === 'GET' && (requestUrl.pathname === '/health' || requestUrl.pathname === '/api/ping')) {
      sendJson(res, 200, { ok: true, app: 'RollSave', version: app.getVersion() });
      return;
    }
    if (req.method !== 'POST' || requestUrl.pathname !== '/api/sync') {
      sendJson(res, 404, { ok: false, error: 'Not found' });
      return;
    }
    if (isRateLimited(remoteAddress)) {
      sendJson(res, 429, { ok: false, error: 'Too many wrong codes. Wait a minute and try again.' });
      return;
    }

    const rawBody = await readRequestBody(req);
    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      sendJson(res, 400, { ok: false, error: 'RollSave could not read that request.' });
      return;
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      sendJson(res, 400, { ok: false, error: 'RollSave could not read that request.' });
      return;
    }
    if (body.apiVersion !== 1) {
      sendJson(res, 400, { ok: false, error: 'Make sure both RollSave apps are updated to the latest version.' });
      return;
    }
    if (!codeMatches(body.code)) {
      recordFailure(remoteAddress);
      sendJson(res, 401, { ok: false, error: 'Wrong pairing code. Check the code shown in RollSave on your laptop.' });
      return;
    }
    failedAttempts.delete(remoteAddress);

    if (!body.snapshot || typeof body.snapshot !== 'object' || Array.isArray(body.snapshot)) {
      sendJson(res, 400, {
        ok: false,
        error: 'The phone sent data RollSave could not read. Make sure both apps are updated.',
      });
      return;
    }
    if (!rendererReady || !mainWindow || mainWindow.isDestroyed()) {
      sendJson(res, 503, {
        ok: false,
        error: 'RollSave on your laptop is still starting. Wait a moment and try again.',
      });
      return;
    }

    const partnerName =
      typeof body.deviceName === 'string' && body.deviceName.trim()
        ? body.deviceName.trim().slice(0, 40)
        : 'Phone';

    let mergedSnapshot;
    try {
      mergedSnapshot = await requestRendererMerge({ deviceName: partnerName, snapshot: body.snapshot });
    } catch (error) {
      const message =
        error && typeof error.message === 'string' ? error.message : 'Sync failed on the laptop app.';
      const timedOut = Boolean(error && error.code === 'RENDERER_TIMEOUT');
      sendJson(res, timedOut ? 504 : 400, { ok: false, error: message });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      apiVersion: 1,
      server: {
        app: 'RollSave',
        version: app.getVersion(),
        deviceName: laptopDeviceName,
        exportedAt: new Date().toISOString(),
      },
      snapshot: mergedSnapshot,
    });
  } catch (error) {
    const status = error && Number.isInteger(error.statusCode) ? error.statusCode : 500;
    const message =
      status === 413
        ? 'That sync file is larger than 32 MB.'
        : 'Something went wrong while syncing. Try again.';
    if (!res.headersSent) sendJson(res, status, { ok: false, error: message });
    else res.end();
  }
}

function startSyncServer(port, attempt) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      void handleHttp(req, res);
    });
    server.on('error', (error) => {
      if (error && error.code === 'EADDRINUSE' && attempt + 1 < SYNC_PORT_TRIES) {
        resolve(startSyncServer(port + 1, attempt + 1));
        return;
      }
      syncServer = null;
      syncPort = SYNC_PORT_START;
      syncServerError =
        error && error.code === 'EADDRINUSE'
          ? `Ports ${SYNC_PORT_START}–${SYNC_PORT_START + SYNC_PORT_TRIES - 1} on this laptop are all busy. Close other RollSave windows or restart the laptop, then try again.`
          : `Sync could not start (${error && error.message ? error.message : 'unknown error'}).`;
      resolve(null);
    });
    server.on('listening', () => {
      syncServer = server;
      syncPort = port;
      syncServerError = null;
      resolve(server);
    });
    server.listen(port, '0.0.0.0');
  });
}

function getLanOrigins() {
  const found = [];
  const interfaces = os.networkInterfaces();
  for (const [name, addresses] of Object.entries(interfaces)) {
    for (const entry of addresses || []) {
      if (entry.family !== 'IPv4' || entry.internal) continue;
      if (entry.address.startsWith('169.254.')) continue;
      found.push({ name, address: entry.address });
    }
  }
  const isVirtual = (name) =>
    /vethernet|hyper-v|virtualbox|vmware|docker|wsl|loopback|tailscale|zerotier|hamachi|radmin|utun/i.test(name);
  const isPrivate = (address) =>
    /^10\./.test(address) || /^192\.168\./.test(address) || /^172\.(1[6-9]|2\d|3[01])\./.test(address);
  const score = (item) => (isVirtual(item.name) ? 2 : 0) + (isPrivate(item.address) ? 0 : 1);
  found.sort((a, b) => score(a) - score(b));
  const preferred = found.filter((item) => !isVirtual(item.name) && isPrivate(item.address));
  const list = preferred.length > 0 ? preferred : found;
  return [...new Set(list.map((item) => `http://${item.address}:${syncPort}`))];
}

function getSyncInfo() {
  const info = {
    isDesktop: true,
    platform: process.platform,
    deviceName: laptopDeviceName,
    port: syncPort,
    addresses: syncServer ? getLanOrigins() : [],
    code: pairingCode,
    running: Boolean(syncServer && syncServer.listening),
  };
  if (syncServerError) info.error = syncServerError;
  return info;
}

function registerIpc() {
  ipcMain.handle('sync:info', () => getSyncInfo());
  ipcMain.handle('sync:rotate', () => {
    pairingCode = generatePairingCode();
    savePairingCode(pairingCode);
    return getSyncInfo();
  });
  ipcMain.on('sync:response', (_event, message) => {
    handleRendererResponse(message);
  });
}

/* ── app lifecycle ───────────────────────────────────────────────────────── */

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.rollsave.desktop');
    }
    Menu.setApplicationMenu(null);
    codeFilePath = path.join(app.getPath('userData'), 'sync-code.json');
    pairingCode = loadOrCreatePairingCode();
    savePairingCode(pairingCode);
    laptopDeviceName = os.hostname() || 'Laptop';
    configureDownloads();
    registerIpc();
    registerAppProtocol();
    await startSyncServer(SYNC_PORT_START, 0);
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    rejectPendingRendererRequests('RollSave is closing.');
    if (syncServer) {
      try {
        syncServer.close();
      } catch {
        // ignore
      }
      syncServer = null;
    }
  });
}
