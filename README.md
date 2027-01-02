<div align="center">

<img src="public/icons/icon-192.png" width="104" height="104" alt="RollSave app icon" />

# RollSave

**Roll the dice once a day. Save whatever it lands on.**

A playful, open-source gamified savings app built with Next.js, a three.js WebGL die, Tailwind CSS and a local-first browser store. Available as a PWA, an offline **Windows desktop app** and an offline **Android app** — no account, no cloud, and your data stays on your devices.

[Features](#features) · [Quick start](#quick-start) · [Environment variables](#environment-variables) · [Deploy to Vercel](#deploy-to-vercel) · [Project structure](#project-structure) · [Desktop app](#windows-desktop-app-exe) · [Sync](#sync-laptop--phone)

</div>

---

> **Status: v1.3.0 — local-first release with the 365-Day Challenge (multiple savings per day and withdraw), and optional laptop ↔ phone sync.** RollSave is a single-person app that saves your profile, rolls, savings, settings and 365-Day Challenge records on each device (`localStorage`). There is no sign-in, no cloud and no server to run. The Windows desktop app and the Android app can optionally merge their data directly over your own Wi-Fi (**Settings → Sync laptop & phone**); JSON backups in **Settings → Your data** remain the manual fallback.

## What is RollSave?

RollSave turns saving money into a tiny daily game:

1. **Roll once per calendar day.** One roll, no rerolls — refreshing, closing the tab or reopening the app keeps today's result locked.
2. **Dice × multiplier = today's target.** The default multiplier is ৳10 (configurable in Settings).
3. **Save it, then confirm it.** A roll stays *pending* until you press **I've Saved It**. Pending and unconfirmed rolls never count toward totals or streaks.
4. **Everything is auditable.** Confirmed savings can be corrected only by editing or deleting them, and every change is appended to an audit trail. Late confirmation of an older pending roll is allowed and counts for its original date.
5. **Your timezone defines "today"** (defaults to `Asia/Dhaka`).

The interface is an app, not a website: `/` opens the dashboard directly, and the installed PWA runs standalone with a mobile bottom nav and a desktop sidebar.

## Features

- **Realistic 3D dice** — a WebGL die (three.js) with rounded bevels, studio lighting, a physical throw, bounce and landing, plus a CSS-3D fallback when WebGL is unavailable. Gentle throw under `prefers-reduced-motion`.
- **Playful dashboard** — greeting and streak pill, a dark dice hero with the roll → confirm flow, total saved with a tappable 3D flip coin, this month's progress, and the last 7 days at a glance.
- **365-Day Challenge** — a dedicated tracker (its own nav tab, page, totals, streak, history and audit trail) separate from the dice game: save any amount from **৳1 to ৳365** in any order, whenever you like — several savings per calendar day are allowed; strike each number off on the interactive 1–365 chart; withdraw a saving if you spend that money to remove it from totals and free its number to save again later; fill missed days later as late catch-ups (future days are never allowed); finish all 365 to reach **৳66,795** and start a new round while old rounds stay read-only. First confirmation starts the round for today, and a final saving completes it on the 365th amount.
- **History** — search, month and status filters, every roll and confirmed saving, late confirm, edit, delete and audit trail.
- **Statistics** — key metrics, daily / weekly / monthly charts, and a consistency heatmap.
- **Calendar** — month view with per-day status, month summary, and a day-detail sheet for confirming, editing, deleting or viewing audit history.
- **Settings** — savings multiplier with live per-face preview, appearance (light / dark / system and sound effects, off by default), timezone, reminder schedule preferences (shared by the dice game and the 365-Day Challenge), local profile (display name only), optional **laptop ↔ phone Wi-Fi sync**, data tools (dice CSV, 365 Challenge CSV, JSON export, validated import including challenge records, clear all local data) and an About section with app install controls.
- **PWA** — web manifest, icons, standalone display, service worker app-shell caching, an `/offline` page and install prompts (Chromium install button plus iOS / browser instructions).
- **Windows desktop app** — Electron shell serving the bundled app from `app://rollsave`, with a tray-free single window, exports saved to `Downloads\RollSave`, and the local sync server for the phone app.
- **Laptop ↔ phone sync** — two-way merge over your own Wi-Fi with a 6-digit pairing code and no cloud: rolls, savings, 365-Day Challenge rounds and savings, edits/deletions, audit trail, profile and shared settings (multiplier, reminders) converge on both devices; theme and sound stay local. Only one active challenge round is kept per device; duplicates are archived and reported in the sync summary.
- **Playful design system** — warm cream canvas, near-black cards, electric-lime accents, saturated icon tiles, chunky pressable buttons, light + dark tokens, accessible dialogs, toasts, empty / loading / error states and reduced-motion support.
- **Honest by default** — no fake data, no fake notifications. Reminder schedules are saved locally, and the UI clearly says that notification delivery is not built yet.

### Current limits / honest status

- **Local-first.** Data lives in `localStorage` on each device. Clearing site/app data (or **Clear all data** in Settings) removes it permanently. Syncing happens only between the RollSave desktop and Android apps, only while the desktop app is open, and only on the same local Wi-Fi; a browser tab does not run a sync server. Back up with **Export JSON** and restore with **Import JSON**.
- **Sync needs both devices on the same Wi-Fi.** There is no relay or cloud copy, so syncing across different networks is not possible; RollSave never sends your data to the internet.
- **No push notifications yet.** Your reminder schedule can be saved, but nothing is delivered to your phone or computer; the Notifications section says so plainly.
- **Single user.** There is no sign-in, no password reset and no multi-profile switching.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org) (App Router, Turbopack) + React 19 + TypeScript 5.9 |
| Styling | Tailwind CSS v4 (CSS-first tokens in `app/globals.css`), Plus Jakarta Sans via `next/font` |
| 3D & motion | [three.js](https://threejs.org) (lazy-loaded WebGL die), CSS 3D coin & dice, Framer Motion |
| Charts | Recharts |
| State | Zustand |
| Validation | Zod |
| Icons | Lucide |
| Storage | Browser `localStorage` (schema-versioned, validated on load) |
| Desktop | [Electron 45](https://www.electronjs.org) + [electron-builder](https://www.electron.build) (NSIS installer, Windows x64) |
| Android | Bundled static export in a Java `WebView` (served from app assets, works offline) |
| Sync | Local Wi-Fi HTTP (`POST /api/sync`) with a 6-digit pairing code, deterministic two-way merge, native Android bridge for LAN requests |
| Hosting | [Vercel](https://vercel.com) (recommended) |

## Quick start

**Prerequisites:** Node.js 20.9 or newer (22 LTS recommended) and npm.

```bash
git clone https://github.com/belalhossain15/savings_app.git
cd savings_app
npm install
npm run dev
```

Open <http://localhost:3000> — that's it. No accounts, no environment variables, no database. Service worker caching and the install prompt only activate in a production build (`npm run build && npm run start`).

## Environment variables

Nothing is required. Every variable is optional and `NEXT_PUBLIC_*` values are inlined into the browser bundle (so they are public).

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Optional | Public URL of the deployment (for example `https://savings-app.vercel.app`). Used for absolute metadata links. Defaults to `http://localhost:3000`. |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Next.js dev server at `http://localhost:3000`. |
| `npm run build` | Production build. |
| `npm run start` | Serve the production build. |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm run lint` | ESLint (flat config, Next.js rules). |
| `npm run icons` | Regenerate PWA icons from the inline SVG (uses `sharp`). |
| `npm run android:sync` | Build the static site and copy it into the Android WebView app (`android/`). |
| `npm run android:icons` | Regenerate Android launcher icons into `android/app/src/main/res/mipmap-*`. |
| `npm run desktop:install` | Install Electron and electron-builder into `desktop/` (one-time). |
| `npm run desktop:sync` | Build the static site, copy it into `desktop/app/` and generate the Windows icons. |
| `npm run desktop:dist` | Package the Windows installer into `release/RollSave-Setup-<version>.exe`. |

## Project structure

```text
app/
  page.tsx            Launch screen → redirects straight to /dashboard
  (app)/              App screens: dashboard, challenge, history, statistics, calendar, settings
  layout.tsx          Plus Jakarta Sans, metadata, viewport, theme boot script
  manifest.ts         Web app manifest (standalone, shortcuts, icons)
  globals.css         Design tokens (light + dark), 3D surfaces, dice and coin styles
  offline/            Offline fallback page
components/
  dashboard/          Dice hero, 365-Day Challenge card, totals, monthly progress, last 7 days, greeting
  challenge/          365-Day Challenge hero, 1–365 grid, missed days, history, entry/edit/withdraw/audit dialogs
  dice/               WebGL die (Dice3D, die-scene.ts), CSS fallback, DiceGlyph
  history/ statistics/ calendar/ settings/ navigation/ pwa/
  ui/                 Primitives: Button, Card, Modal, Input, Switch, Toaster, Coin3D, Logo, …
lib/
  local/              LocalRepository — the single localStorage-backed data store
  savings/            Pure domain logic: engine, dice, dates, currency, repository contract
  challenge/          Pure 365-Day Challenge logic: progress, streaks, missed days, round editability, audit helpers
  data/ sound/        CSV/JSON export, validated import, Web Audio sound synth
  sync/               Wire schema, deterministic merge, sync meta + phone/laptop orchestration
  config.ts theme.ts  App constants, storage keys, theme tokens
stores/               Zustand stores (savings, UI, PWA)
types/                Domain types + sync wire format and native/preload bridges
public/
  sw.js               Service worker (app-shell caching + /offline fallback)
  icons/              PWA icons (192, 512, maskable, apple-touch)
android/             Android Studio project (offline WebView wrapper → APK)
desktop/             Electron app (main process, preload bridge, generated web bundle)
scripts/             Icon generators and Android/desktop static-export sync scripts
docs/ANDROID.md       Step-by-step APK build guide (Android Studio)
docs/DESKTOP.md       Windows desktop app: install and build guide
docs/SYNC.md          Laptop ↔ phone Wi-Fi sync: setup, merge rules, troubleshooting
docs/DEPLOYMENT.md    GitHub → Vercel → Android (TWA) deployment guide
```

## Deploy to Vercel

RollSave is a standard Next.js app and deploys to Vercel with zero configuration.

1. Push this repository to GitHub (already at <https://github.com/belalhossain15/savings_app>).
2. In Vercel: **Add New… → Project → Import** the `savings_app` repository.
3. Framework preset: **Next.js** (auto-detected). Build command `next build`, output handled automatically.
4. Optionally add one environment variable for **Production**:
   - `NEXT_PUBLIC_SITE_URL=https://<your-production-domain>` — update after the first deploy gives you the final URL, then redeploy.
5. Click **Deploy**. Every push to `main` then ships automatically.

No database, API keys or secrets are needed.

Or use the button:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/belalhossain15/savings_app)

Step-by-step notes, CLI usage, post-deploy checks and Android APK packaging live in **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

## Android app (APK)

Download and install **[RollSave-1.3.0.apk](https://github.com/belalhossain15/savings_app/releases/latest/download/RollSave-1.3.0.apk)** on your phone (the signed release build). It bundles the whole app, works fully offline, and can sync with the desktop app over Wi-Fi.

To build it yourself, run `npm run android:sync` (and optionally `npm run android:icons`), then open the `android/` folder in Android Studio and choose **Build → Build App Bundle(s) / APK(s) → Build APK(s)**, or run `.\gradlew.bat assembleRelease` from `android/`. The full beginner-friendly walkthrough is in **[docs/ANDROID.md](docs/ANDROID.md)**.

## Windows desktop app (EXE)

Download and install **[RollSave-Setup-1.3.0.exe](https://github.com/belalhossain15/savings_app/releases/latest/download/RollSave-Setup-1.3.0.exe)** on your laptop. It is a self-contained Electron app: offline, no account, exports saved to `Downloads\RollSave`, and it runs the local sync server that the phone app connects to.

If Windows SmartScreen says “Windows protected your PC”, click **More info → Run anyway** (the installer is not signed with a paid certificate). To build it from source:

```powershell
npm install
npm run desktop:install
npm run desktop:sync
npm run desktop:dist
```

The installer is written to `release\RollSave-Setup-<version>.exe`. See **[docs/DESKTOP.md](docs/DESKTOP.md)** for installation, data locations, architecture and troubleshooting.

## Sync laptop & phone

1. Open the same Wi-Fi on both devices and keep RollSave open on the laptop.
2. On the laptop: **Settings → Sync laptop & phone** — note the address (for example `192.168.0.5:47810`) and the 6-digit pairing code. Allow RollSave on **Private networks** if Windows Firewall asks.
3. On the phone: **Settings → Sync laptop & phone** — enter the address and code, then tap **Sync now**.

Both apps merge rolls, savings, 365-Day Challenge rounds and savings, edits/deletions, the audit trail, profile and shared settings, so each ends up with the complete set. Theme and sound stay local. Nothing leaves your Wi-Fi; there is no cloud relay. The phone remembers the address and code for next time. Detailed steps, conflict rules and troubleshooting are in **[docs/SYNC.md](docs/SYNC.md)**.

## Data & privacy

- Your display name, rolls, savings, 365-Day Challenge rounds and savings, audit logs and settings are stored under the `rollsave.data.v1` key in this device's `localStorage`. Theme and sound preferences use `rollsave.theme` and `rollsave.sound`; the last-sync bookkeeping uses `rollsave.sync.v1`.
- Nothing is sent to an internet server. The app works fully offline once loaded. Optional Wi-Fi sync exchanges data directly between your own desktop and Android apps on the same local network.
- **Export JSON** creates a complete backup; **Import JSON** validates the file before merging and never overwrites existing records.
- **Clear all data** wipes the local store, starts fresh with an empty profile and forgets the last-sync history.

## Contributing

Issues and pull requests are welcome. Before opening a PR, run:

```bash
npm run typecheck
npm run lint
npm run build
```

CI runs the same checks on every push and pull request.

## License

[MIT](LICENSE) © RollSave contributors
