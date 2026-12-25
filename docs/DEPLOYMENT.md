# Deploying RollSave

This guide covers:

1. [Pushing the code to GitHub](#1-push-to-github)
2. [Deploying the web app to Vercel](#2-deploy-to-vercel)
3. [Post-deploy verification](#3-post-deploy-verification)
4. [Environment variables](#4-environment-variables)
5. [Packaging RollSave as an Android APK (TWA)](#5-packaging-rollsave-as-an-android-apk-twa)

---

## 1. Push to GitHub

The repository is already initialised and tracks `main`, with the remote:

```text
https://github.com/belalhossain15/savings_app
```

For day-to-day changes:

```bash
git status
git add .
git commit -m "Describe your change"
git push
```

`.env.local`, `.next/`, `node_modules/` and `*.tsbuildinfo` are gitignored. RollSave has no server secrets, but never commit keystores or signing certificates.

CI (`.github/workflows/ci.yml`) runs typecheck, lint and production build on every push to `main` and on every pull request.

## 2. Deploy to Vercel

### Option A — Vercel dashboard (recommended)

1. Go to <https://vercel.com/new> and sign in with GitHub.
2. **Import** the `belalhossain15/savings_app` repository (install the Vercel GitHub app for the account if prompted).
3. Keep the detected framework preset **Next.js** and the default build settings (`npm run build`, Node.js 22.x).
4. Optionally, under **Environment Variables**, add one variable for the **Production** environment (and **Preview** if you want branch deploys to work too):

   | Name | Value | Notes |
   | --- | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | `https://<your-project>.vercel.app` | Optional. Use the final production URL (custom domain if you have one). Only affects absolute metadata links. Update and redeploy after the first deploy if needed. |

5. Click **Deploy**. The first build takes a minute or two (it also downloads the Plus Jakarta Sans font at build time).

After deploying, open **Project → Settings → Domains** to see the assigned URL. If you set `NEXT_PUBLIC_SITE_URL`, make sure it matches that URL exactly (no trailing slash) and redeploy.

Every push to `main` now creates a production deployment; pull requests get their own preview URLs.

### Option B — Vercel CLI

```bash
npx vercel login
npx vercel link            # link this folder to a new/existing Vercel project
npx vercel env add NEXT_PUBLIC_SITE_URL production    # optional: enter https://<your-domain>
npx vercel --prod
```

### What is *not* needed

- No `vercel.json`: Next.js is detected automatically and the `headers()` for `/sw.js` in `next.config.ts` are applied by Vercel.
- No server, database, API keys or secrets. RollSave is a static client-side app; all data is stored in each visitor's browser (`localStorage`).

## 3. Post-deploy verification

Open your deployment URL and check:

- `/` opens `/dashboard` directly — there is no login screen.
- The dashboard shows the 3D die (`data-renderer="webgl"` on `.dice3d` in DevTools).
- Rolling → **I've Saved It** adds a saving and increments the streak; refreshing keeps the roll locked.
- Creating a roll or saving survives a full page reload (stored under `rollsave.data.v1` in DevTools → Application → Local Storage).
- `/manifest.webmanifest` returns the manifest; Chrome's install icon appears in the address bar.
- `public/sw.js` is served at `/sw.js` with `Cache-Control: no-cache, no-store, must-revalidate` and `Service-Worker-Allowed: /`.
- In DevTools → Application → Service Workers the worker is **activated** and caches `rollsave-v2-shell` and `rollsave-v2-pages`; going offline and opening an uncached route shows `/offline`.
- Light and dark themes, mobile bottom nav and desktop sidebar all render correctly.

## 4. Environment variables

RollSave needs **no** environment variables to build or run.

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Optional | Public URL of the deployment, used for absolute metadata links. |

Remember: `NEXT_PUBLIC_*` values are baked into the client bundle at **build time**, so redeploy after changing them. Each environment (Production / Preview / Development) has its own set of variables in Vercel.

## 5. Packaging RollSave as an Android APK (TWA)

The recommended route is a **Trusted Web Activity**: a thin Android shell that opens the deployed HTTPS PWA full-screen in Chrome's engine, keeping the service worker and offline shell. (RollSave does not send push notifications yet; see the Notifications section in the app.)

1. **Deploy first.** TWA loads the live site over HTTPS, and the service worker only registers in production builds.
2. **Install Android Studio** with the Android SDK (API 35/36), Build-Tools and Platform-Tools.
3. **Generate the Android project** with either:
   - [PWABuilder](https://www.pwabuilder.com) → enter your URL → Android → download the package and unzip, or
   - Bubblewrap CLI: `npm i -g @bubblewrap/cli` then `bubblewrap init --manifest https://<your-domain>/manifest.webmanifest` (choose package ID e.g. `app.rollsave.twa`).
4. **Open the generated `android/` folder in Android Studio**, let Gradle sync, then **Build → Build Bundle(s)/APK(s) → Build APK(s)**. The debug APK lands in `android/app/build/outputs/apk/debug/`. Install it with `adb install -r app-debug.apk` or by copying it to the phone.
5. **Hide the browser address bar (Digital Asset Links).** Create a route at `app/.well-known/assetlinks.json/route.ts` that returns:

   ```ts
   import { NextResponse } from 'next/server';

   export const dynamic = 'force-static';

   export function GET() {
     return NextResponse.json([
       {
         relation: ['delegate_permission/common.handle_all_urls'],
         target: {
           namespace: 'android_app',
           package_name: 'app.rollsave.twa',
           sha256_cert_fingerprints: ['<SHA-256 FINGERPRINT OF YOUR SIGNING KEY>'],
         },
       },
     ]);
   }
   ```

   Get the fingerprint with `keytool -list -v -keystore <your.keystore> -alias <alias>` (Bubblewrap prints it as well). Deploy, then confirm `https://<your-domain>/.well-known/assetlinks.json` loads.
6. **Release builds.** Create an upload keystore in Android Studio (**Build → Generate Signed App Bundle / APK**), keep it safe, and build an **AAB** for Google Play or a signed **release APK** for direct sharing. If you use Play App Signing, add Google's SHA-256 fingerprint from Play Console → *App integrity* to `assetlinks.json` as an additional entry.
7. **Alternative — Capacitor (bundled, no hosting).** RollSave has no API routes or server actions, so `output: 'export'` plus `npx cap add android` can bundle the app inside an offline WebView. You must ship a new APK for each update, so prefer TWA unless you specifically need a fully bundled build.

> **Note on data in an APK/TWA:** savings are stored per browser/WebView storage. Data entered in Chrome on the phone will not appear inside a separately installed TWA at a different origin, and clearing the app's storage removes it — use **Export JSON / Import JSON** to move or back up your savings.
