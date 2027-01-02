# RollSave for Windows (desktop app)

RollSave is available as a normal Windows program built with Electron. It
bundles the same web app inside the installer, runs entirely offline, and adds
one desktop extra: **two-way Wi-Fi sync with the RollSave Android app**.

The ready-to-install file is
**[RollSave-Setup-1.3.0.exe](https://github.com/belalhossain15/savings_app/releases/latest/download/RollSave-Setup-1.3.0.exe)**
(download it from the Releases page, or copy a local build to the repository
root). The desktop project lives in `desktop/`.

---

## 1. Install on your laptop

1. Run **`RollSave-Setup-1.3.0.exe`**.
2. If Windows shows **“Windows protected your PC”** (SmartScreen), click
   **More info → Run anyway**. This installer is built locally and is not signed
   with a paid publisher certificate, so Windows does not recognise its
   publisher yet.
3. Choose where to install it (the default is fine), click **Install**, then
   **Finish**. RollSave opens and adds shortcuts to the desktop and Start menu.
4. That’s it. No account, no server and no internet connection is needed.

### Where things live

- **Your data:** saved inside the app in `%APPDATA%\RollSave`, completely separate
  from your browser. It stays there when you update or uninstall the app; use
  **Settings → Your data → Clear all data** to wipe it.
- **Pairing code:** kept in `%APPDATA%\RollSave\sync-code.json` so it is the same
  every time you open the app. Use **New code** in Settings → Sync to replace it.
- **Exports and backups:** **Download JSON / Download CSV** files are saved to
  `Downloads\RollSave\`.
- **Updates:** download and run the newer `RollSave-Setup-<version>.exe`; your
  data stays in place. There is no automatic updater.
- **Uninstall:** Windows **Settings → Apps → Installed apps → RollSave →
  Uninstall**. Delete `%APPDATA%\RollSave` afterwards if you also want to remove
  the saved data and pairing code.

RollSave runs only one window at a time; opening it again focuses the existing
window. Web links open in your normal browser, and the app never loads remote
pages.

## 2. Sync with your phone

Open **Settings → Sync laptop & phone** on the laptop. It shows the laptop’s
Wi-Fi address and a 6-digit pairing code. Enter those in the RollSave Android
app (**Settings → Sync laptop & phone → Sync now**).

The full setup steps, what gets merged, conflict rules and troubleshooting are
in **[SYNC.md](SYNC.md)**.

> Sync works only while RollSave is open on the laptop, and both devices must be
> on the same Wi-Fi. If Windows asks whether to let RollSave communicate on the
> network, allow **Private networks**.

---

## 3. Build the installer from source

**Prerequisites:** Node.js 20.9 or newer (22 LTS recommended) on Windows x64.
The desktop dependencies are separate from the web app and are installed into
`desktop/node_modules`.

```powershell
npm install                # root web app dependencies
npm run desktop:install    # Electron + electron-builder into desktop/
npm run desktop:sync       # static export → desktop/app + desktop/assets icons
npm run desktop:dist       # package the NSIS installer
Copy-Item release\RollSave-Setup-1.3.0.exe .\RollSave-Setup-1.3.0.exe
```

`npm run desktop:sync` builds the static Next.js export (`ROLLSAVE_STATIC_EXPORT=1`),
copies it to `desktop/app/`, and generates `desktop/assets/icon.png` and a
multi-size `icon.ico` from `public/icons/icon-512.png` using `sharp`.

`npm run desktop:dist` runs `electron-builder --win nsis --x64` and writes the
installer to `release/` (`RollSave-Setup-<version>.exe`) alongside an unpacked
`release/win-unpacked/RollSave.exe` you can launch without installing.

> If `npm run desktop:dist` reports that Electron failed to install or
> `electron.exe` is missing, run `node desktop/node_modules/electron/install.js`
> once from the repository root to download the Electron binary, then package
> again.

### Try the unpacked app quickly

```powershell
.\release\win-unpacked\RollSave.exe
```

### Desktop project layout

```text
desktop/
  package.json     Electron + electron-builder config (NSIS x64, output ../release)
  main.cjs         Main process: app:// protocol, window, downloads, LAN sync server
  preload.cjs      Safe bridge → window.RollSaveDesktop (sync info, rotate code, sync requests)
  app/             Generated static site copy (gitignored; created by desktop:sync)
  assets/          Generated icon.png + icon.ico (created by desktop:sync)
scripts/build-desktop.mjs   Static export + copy + icon generation
```

### How the desktop shell works

- The static site is served from the custom privileged origin `app://rollsave`
  by `protocol.handle` in `desktop/main.cjs`, with its own MIME map. A stable
  origin means `localStorage` survives updates and app restarts. No service
  worker is registered in the desktop app (`stores/usePwaStore.ts` skips it when
  `window.RollSaveDesktop.isDesktop` is true).
- **Sync server:** a Node `http` server listening on `0.0.0.0` on port `47810`
  (falling back through `47819` if busy). It exposes `GET /health` and
  `POST /api/sync`. Each sync request must carry the 6-digit pairing code; once
  accepted, it is forwarded over IPC to the renderer (`sync:request` /
  `sync:response`, 20-second timeout), where `handleIncomingSync()` validates and
  merges it and returns the merged snapshot. Wrong codes are rate-limited.
- **Addresses:** the Settings card lists private IPv4 addresses from Wi-Fi or
  Ethernet adapters, skipping common virtual adapters where possible.
- **Downloads:** `will-download` saves exported files into `Downloads\RollSave`
  with a timestamp suffix instead of overwriting existing files.
- **Security:** the renderer runs with `contextIsolation: true`,
  `nodeIntegration: false` and `sandbox: true`; navigation away from
  `app://rollsave` is blocked and external links open in the default browser.

### Start from the source tree (development)

```powershell
npm run desktop:sync
npm --prefix desktop start
```

## Version history

- **1.3.0** — 365-Day Challenge now allows **multiple savings per calendar day**
  and adds a **withdraw** flow for spent money: withdrawing removes the amount
  from totals/progress, keeps the audit trail, frees its number to save again
  later, and reopens a completed current round; backup, CSV export and Wi-Fi
  sync keep multiple same-day savings.
- **1.2.0** — adds the separate **365-Day Challenge** tracker (৳1–৳365 in any
  order, one amount per calendar day, late catch-ups, ৳66,795 total, restartable
  rounds, own history and audit trail), included in JSON backups, CSV export
  and two-way Wi-Fi sync; reminder schedule is shared by both trackers.
- **1.1.0** — first Windows desktop build; two-way Wi-Fi sync with the Android
  app (pairing code, deterministic merge, conflict resolution).
- **1.0.0** — web PWA and offline Android WebView app.
