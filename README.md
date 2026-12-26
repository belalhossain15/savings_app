<div align="center">

<img src="public/icons/icon-192.png" width="104" height="104" alt="RollSave app icon" />

# RollSave

**Roll the dice once a day. Save whatever it lands on.**

A playful, open-source gamified savings PWA built with Next.js, a three.js WebGL die, Tailwind CSS and a local-first browser store. No account, no server, no cloud — everything stays on your device.

[Features](#features) · [Quick start](#quick-start) · [Environment variables](#environment-variables) · [Deploy to Vercel](#deploy-to-vercel) · [Project structure](#project-structure)

</div>

---

> **Status: v1.0.0 — local-only release.** RollSave is a single-person app that saves your profile, rolls, savings and settings in this browser's `localStorage`. There is no sign-in, no sync and no server to run. Use the JSON backup in **Settings → Your data** to move your savings to another device or browser.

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
- **History** — search, month and status filters, every roll and confirmed saving, late confirm, edit, delete and audit trail.
- **Statistics** — key metrics, daily / weekly / monthly charts, and a consistency heatmap.
- **Calendar** — month view with per-day status, month summary, and a day-detail sheet for confirming, editing, deleting or viewing audit history.
- **Settings** — savings multiplier with live per-face preview, appearance (light / dark / system and sound effects, off by default), timezone, reminder schedule preferences, local profile (display name only), data tools (export CSV / JSON, validated import, clear all local data) and an About section with app install controls.
- **PWA** — web manifest, icons, standalone display, service worker app-shell caching, an `/offline` page and install prompts (Chromium install button plus iOS / browser instructions).
- **Playful design system** — warm cream canvas, near-black cards, electric-lime accents, saturated icon tiles, chunky pressable buttons, light + dark tokens, accessible dialogs, toasts, empty / loading / error states and reduced-motion support.
- **Honest by default** — no fake data, no fake notifications. Reminder schedules are saved locally, and the UI clearly says that notification delivery is not built yet.

### Current limits / honest status

- **Local to one browser.** Data lives in `localStorage` on this device only. Clearing site data (or **Clear all data** in Settings) removes it permanently; nothing syncs between browsers or phones. Back up with **Export JSON** and restore with **Import JSON**.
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

## Project structure

```text
app/
  page.tsx            Launch screen → redirects straight to /dashboard
  (app)/              App screens: dashboard, history, statistics, calendar, settings
  layout.tsx          Plus Jakarta Sans, metadata, viewport, theme boot script
  manifest.ts         Web app manifest (standalone, shortcuts, icons)
  globals.css         Design tokens (light + dark), 3D surfaces, dice and coin styles
  offline/            Offline fallback page
components/
  dashboard/          Dice hero, totals, monthly progress, last 7 days, greeting
  dice/               WebGL die (Dice3D, die-scene.ts), CSS fallback, DiceGlyph
  history/ statistics/ calendar/ settings/ navigation/ pwa/
  ui/                 Primitives: Button, Card, Modal, Input, Switch, Toaster, Coin3D, Logo, …
lib/
  local/              LocalRepository — the single localStorage-backed data store
  savings/            Pure domain logic: engine, dice, dates, currency, repository contract
  data/ sound/        CSV/JSON export, validated import, Web Audio sound synth
  config.ts theme.ts  App constants, storage keys, theme tokens
stores/               Zustand stores (savings, UI, PWA)
public/
  sw.js               Service worker (app-shell caching + /offline fallback)
  icons/              PWA icons (192, 512, maskable, apple-touch)
android/             Android Studio project (offline WebView wrapper → APK)
scripts/             Icon generators and the Android static-export sync script
docs/ANDROID.md       Step-by-step APK build guide (Android Studio)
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

To build a self-contained APK that works fully offline (no hosting needed), open the `android/` folder in Android Studio and choose **Build → Build App Bundle(s) / APK(s) → Build APK(s)**. The full beginner-friendly walkthrough is in **[docs/ANDROID.md](docs/ANDROID.md)**.

## Data & privacy

- Your display name, rolls, savings, audit log and settings are stored under the `rollsave.data.v1` key in this browser's `localStorage`. Theme and sound preferences use `rollsave.theme` and `rollsave.sound`.
- Nothing is sent to a server. The app works fully offline once loaded.
- **Export JSON** creates a complete backup; **Import JSON** validates the file before merging and never overwrites existing records.
- **Clear all data** wipes the local store and starts fresh with an empty profile.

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
