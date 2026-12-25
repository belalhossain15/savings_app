<div align="center">

<img src="public/icons/icon-192.png" width="104" height="104" alt="RollSave app icon" />

# RollSave

**Roll the dice once a day. Save whatever it lands on.**

A playful, open-source gamified savings PWA built with Next.js, a three.js WebGL die, Tailwind CSS and Supabase (in progress).

[Features](#features) · [Quick start](#quick-start) · [Environment variables](#environment-variables) · [Deploy to Vercel](#deploy-to-vercel) · [Roadmap](#roadmap)

</div>

---

> **Status: Phase 2 preview (UI/UX complete).** The app currently runs in **demo mode**: accounts, rolls and settings live in your browser's local storage, and there is no server yet. Real authentication, cloud sync and Web Push reminders are planned for Phases 3–5. See the [Roadmap](#roadmap) and [Current limits](#current-limits--honest-status).

## What is RollSave?

RollSave turns saving money into a tiny daily game:

1. **Roll once per calendar day.** One roll, no rerolls — refresh or switch devices and today's result stays the same.
2. **Dice × multiplier = today's target.** The default multiplier is ৳10 (configurable in Settings).
3. **Save it, then confirm it.** A roll stays *pending* until you press **I've Saved It**. Pending rolls never count toward totals or streaks.
4. **Everything is auditable.** Confirmed savings can be edited or deleted, and every change is recorded in an append-only audit trail. Late confirmation of a past pending roll is allowed and counts for its original date.
5. **Your timezone defines "today"** (defaults to `Asia/Dhaka`).

The interface is an app, not a website: `/` launches straight into the dashboard (or sign-in), and the installed PWA runs standalone with a mobile bottom nav and a desktop sidebar.

## Features

### Available now (Phase 2)

- **Realistic 3D dice** — a WebGL die (three.js) with rounded bevels, studio lighting, a physical throw, bounce and landing, plus a CSS-3D fallback when WebGL is unavailable. Gentle throw under `prefers-reduced-motion`.
- **Dashboard** — greeting and streak pill, the dice hero with the roll → confirm flow, total saved with a 3D flip coin, this month's progress, and the last 7 days at a glance.
- **History** — search, month and status filters, every roll and confirmed saving, late confirm, edit, delete and audit trail.
- **Statistics** — key metrics, daily / weekly / monthly charts, and a consistency heatmap.
- **Calendar** — month view with per-day status, month summary, and a day-detail sheet for confirming, editing, deleting or viewing audit history.
- **Settings** — savings multiplier with live per-face preview, appearance (light / dark / system and sound effects, off by default), timezone, reminder schedule preferences, account, data tools (reset demo, export CSV / JSON, import backup, clear local data) and an About section with app install controls.
- **PWA** — web manifest, icons, standalone display, service worker app-shell caching, an `/offline` page and install prompts (Chromium install button plus iOS / browser instructions).
- **Playful 3D design system** — light and dark lavender-candy themes, chunky pressable buttons, raised cards, CSS tokens, accessible dialogs, toasts, empty / loading / error states and reduced-motion support.
- **Demo auth** — sign in, register, forgot / reset password screens backed by a local demo session (`Try demo` → `demo@rollsave.app` / `rollsave-demo`, seeded with months of sample history).
- **Honest placeholders** — reminder delivery and other server-backed features are clearly labelled as coming in later phases and are never faked.

### Current limits / honest status

- Data is stored **only in this browser** while `NEXT_PUBLIC_DEMO_MODE=true`. Clearing site data (or *Clear local data* in Settings) removes it; there is no sync between devices yet.
- Reminder schedules can be saved, but **no push notifications are sent** yet — delivery arrives in Phase 5 with Supabase Edge Functions and VAPID Web Push.
- With `NEXT_PUBLIC_DEMO_MODE=false` and no Supabase project configured, the app shows its "backend not connected" notices instead of pretending to sync.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org) (App Router, Turbopack) + React 19 + TypeScript 5.9 |
| Styling | Tailwind CSS v4 (CSS-first tokens in `app/globals.css`), Inter via `next/font` |
| 3D & motion | [three.js](https://threejs.org) (lazy-loaded WebGL die), CSS 3D coin & dice, Framer Motion |
| Charts | Recharts |
| State | Zustand |
| Validation | Zod |
| Icons | Lucide |
| Backend (Phase 3+) | [Supabase](https://supabase.com) (Postgres + Row Level Security, Auth, Edge Functions) |
| Hosting | [Vercel](https://vercel.com) (recommended) |

## Quick start

**Prerequisites:** Node.js 20.9 or newer (22 LTS recommended) and npm.

```bash
git clone https://github.com/belalhossain15/savings_app.git
cd savings_app
npm install
```

Create `.env.local` from the example:

```bash
cp .env.example .env.local
```

For the Phase 2 preview, enable demo mode in `.env.local`:

```dotenv
NEXT_PUBLIC_DEMO_MODE=true
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Start the dev server:

```bash
npm run dev
```

Open <http://localhost:3000> and press **Try demo** on the sign-in screen (or use `demo@rollsave.app` / `rollsave-demo`). Service worker caching and the install prompt only activate in a production build (`npm run build && npm run start`).

## Environment variables

Everything prefixed with `NEXT_PUBLIC_` is inlined into the browser bundle and is **public**. Never place service-role keys or VAPID private keys in these variables.

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_DEMO_MODE` | Yes | `true` runs the app against the in-browser demo repo (sample data only). Must be `false` for real use. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Public URL of the deployment (for example `https://savings-app.vercel.app`). Used for metadata and auth redirect links. |
| `NEXT_PUBLIC_SUPABASE_URL` | Phase 3+ | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Phase 3+ | Supabase anon / publishable key. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Phase 5+ | Public half of the Web Push VAPID key pair. |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Next.js dev server at `http://localhost:3000`. |
| `npm run build` | Production build. |
| `npm run start` | Serve the production build. |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm run lint` | ESLint (flat config, Next.js rules). |
| `npm run icons` | Regenerate PWA icons from the inline SVG (uses `sharp`). |

## Project structure

```text
app/
  (app)/              Authenticated app screens: dashboard, history, statistics, calendar, settings
  login/ register/    Auth screens (forgot-password, reset-password, auth/callback)
  layout.tsx          Inter font, metadata, viewport, theme boot script
  manifest.ts         Web app manifest (standalone, shortcuts, icons)
  globals.css         Design tokens (light + dark), 3D surfaces, dice and coin styles
  offline/            Offline fallback page
components/
  dashboard/          Dice hero, totals, monthly progress, last 7 days, greeting
  dice/               WebGL die (Dice3D, die-scene.ts), CSS fallback, DiceGlyph
  history/ statistics/ calendar/ settings/ auth/ navigation/ pwa/
  ui/                 Primitives: Button, Card, Modal, Input, Switch, Toaster, Coin3D, Logo, …
lib/
  savings/            Pure domain logic: engine, dice, dates, currency, repository contract
  demo/               In-browser demo repository and seeded fixtures
  auth/ data/ sound/  Demo auth, CSV/JSON export & import, Web Audio sound synth
  config.ts theme.ts  App constants, env flags, theme tokens
stores/               Zustand stores (auth, savings, UI, PWA)
public/
  sw.js               Service worker (app-shell caching + /offline fallback)
  icons/              PWA icons (192, 512, maskable, apple-touch)
docs/DEPLOYMENT.md    GitHub → Vercel → Android (TWA) deployment guide
```

## Deploy to Vercel

RollSave is a standard Next.js app and deploys to Vercel with zero configuration.

1. Push this repository to GitHub (already at <https://github.com/belalhossain15/savings_app>).
2. In Vercel: **Add New… → Project → Import** the `savings_app` repository.
3. Framework preset: **Next.js** (auto-detected). Build command `next build`, output handled automatically.
4. Add environment variables for **Production** (and optionally Preview):
   - `NEXT_PUBLIC_DEMO_MODE=true` — for the demo preview (later `false` with Supabase keys);
   - `NEXT_PUBLIC_SITE_URL=https://<your-production-domain>` — update after the first deploy gives you the final URL, then redeploy.
5. Click **Deploy**. Every push to `main` then ships automatically.

Or use the button:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/belalhossain15/savings_app)

Step-by-step notes, CLI usage, post-deploy checks and Android APK packaging live in **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

## Roadmap

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Rules, domain engine, data model, architecture decisions | ✅ Done |
| 2 | UI/UX: app shell, 3D dice, playful 3D theme, screens, PWA & offline shell | ✅ Done |
| 3 | Supabase backend: schema, RLS, roll/confirm RPCs, real auth | ⏳ Next |
| 4 | Cloud sync, conflict resolution, offline queue, import/export | Planned |
| 5 | Real Web Push reminders: Edge Functions, VAPID, schedules | Planned |
| 6 | Automated tests (engine + RLS) and CI hardening | Planned |
| 7 | Docs, open-source polish, Android (TWA) packaging | Planned |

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
