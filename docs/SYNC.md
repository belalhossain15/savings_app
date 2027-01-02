# Sync your laptop & phone

RollSave can keep the RollSave **Windows desktop app** and the **Android app** in
step without an account, a cloud server or the internet. The two apps talk
directly to each other over your own Wi-Fi: the laptop runs a small local sync
server, and the phone sends its data to it when you tap **Sync now**.

- **Both ways:** rolls, confirmed savings, 365-Day Challenge rounds and
  savings, edits/deletions, the audit trail, your profile and shared settings
  (multiplier and reminder schedule) are merged. After a sync both devices have
  the complete set.
- **Kept separate:** light/dark theme and sound effects stay local to each
  device.
- **No cloud:** nothing is sent to the internet. If the two devices cannot meet
  on the same network, nothing is lost — each keeps working offline and you can
  use a JSON backup as a fallback.

> **Version needed:** RollSave **1.3.0** on both the laptop
> (`RollSave-Setup-1.3.0.exe`) and the phone (`RollSave-1.3.0.apk`) for
> multiple same-day Challenge savings and withdrawals. Older apps still sync
> dice and basic challenge data, but update both devices to keep every
> same-day saving and withdrawal in step.

---

## 1. Before you start

1. Install and open RollSave on your **laptop** (see [DESKTOP.md](DESKTOP.md)).
2. Install RollSave on your **phone** (see [ANDROID.md](ANDROID.md)).
3. Connect both devices to the **same Wi-Fi network** (for example your home
   Wi-Fi). Guest Wi-Fi networks that isolate devices from each other will not
   work.

## 2. On the laptop

1. Open **RollSave → Settings → Sync laptop & phone**.
2. The card should say **“Sync is ready.”** It shows:
   - **This laptop’s address**, for example `192.168.0.5:47810` (use the
     address that looks like your Wi-Fi network — usually starting with
     `192.168.` or `10.`).
   - A **6-digit pairing code**, for example `482913`.
3. If Windows shows a firewall prompt the first time, tick **Private networks**
   and click **Allow access**. (If you missed the prompt, see
   [Troubleshooting](#troubleshooting).)
4. Keep RollSave open on the laptop while syncing. It can stay on any screen —
   you do not need to leave Settings open.

> **New code:** Click **New code** on the laptop to replace the pairing code.
> The old code stops working immediately; type the new one on your phone the
> next time you sync. The code is remembered across restarts in
> `%APPDATA%\RollSave\sync-code.json`.

## 3. On the phone

1. Open **RollSave → Settings → Sync laptop & phone**.
2. Type the laptop’s **address** (for example `192.168.0.5:47810`; `http://` is
   added for you) and the **6-digit pairing code**.
3. Tap **Sync now**.
4. The first time, your phone and laptop merge everything and show
   **“Synced with …”** with a short summary. The phone remembers the address
   and code, so next time you only need to tap **Sync now**.

If there is anything new on either side, it is merged. If both sides already
match, RollSave says **“Everything is already in sync.”**

## 4. Everyday use

- Roll and save on either device as usual. When you want them back together,
  open **Settings → Sync laptop & phone** on the phone and tap **Sync now**.
- Anything you changed on the laptop since the last sync (rolls, savings,
  multiplier, reminders, display name) comes back to the phone in the same
  response.
- If you are away from home, keep using RollSave normally on both devices. The
  next sync over Wi-Fi merges the changes.

---

## How conflicts are resolved

Both apps run the same deterministic merge rules, so they always end up with the
same result:

| Situation | What RollSave keeps |
| --- | --- |
| Both devices rolled on the same calendar day | The roll that already has a confirmed saving wins. If neither is confirmed (or both are), the earlier roll wins. The losing roll and its savings are removed and counted as a resolved conflict. |
| Two active savings exist for the same roll | The earliest confirmation wins; extras are removed. |
| A saving was edited on both devices | The version with the newest `updatedAt` wins. |
| A saving was deleted on one device | The deletion is kept as a timestamped tombstone so it wins over an older edit. |
| Audit trail | Entries for surviving savings from both devices are kept, de-duplicated and numbered in chronological order. Challenge audit logs are de-duplicated the same way. |
| 365-Day Challenge round exists only on one device | It is copied to the other device. If both devices started or completed different rounds, the most progressed active round stays active and the other is archived; completed rounds are kept in history. |
| Two active challenge savings use the same number | The earliest confirmation wins; the duplicate is removed and counted as a conflict. Several savings on the same calendar day are all kept. |
| A challenge saving was edited or deleted on both devices | The newest `updatedAt` wins; deletions stay as tombstones, matching the dice-saving rules. |
| Profile or shared setting changed on both devices (different fields) | Both changes are kept (field-by-field three-way merge against the last synced values). |
| Same profile field or setting changed on both devices | The newest change wins. |

**Not shared:** theme (light/dark/system), sound effects, the pairing code and
the saved laptop address. Those always stay on the device where you set them.

## Privacy and security

- Sync only runs while RollSave is open on the laptop. Closing the app stops the
  server.
- The laptop listens on your local network on port **47810** (if that port is
  busy it tries 47810–47819). Only two routes exist: `GET /health` for checking
  that the laptop is reachable, and `POST /api/sync`, which requires the pairing
  code.
- A wrong pairing code is rejected. After 12 wrong attempts from one device in a
  minute, further attempts are paused for a minute.
- Traffic is plain HTTP on your local network — it is not encrypted. Use sync
  only on a Wi-Fi network you trust (for example your home network), not on
  public Wi-Fi.
- RollSave never sends your data to the internet, and the laptop only accepts
  data that passes the same validation rules as a JSON backup import.

## Troubleshooting

| What you see | What to try |
| --- | --- |
| **“Couldn’t reach your laptop.”** | Make sure RollSave is open on the laptop, both devices are on the same Wi-Fi, and the address has no typing mistakes. On the laptop, open Settings → Sync and try the other address if more than one is listed. |
| Windows never asked about the firewall, or the phone still cannot connect | Open **Windows Security → Firewall & network protection → Allow an app through firewall**, find **RollSave** (or `RollSave.exe`), enable **Private**, and click OK. Also make sure your Wi-Fi network profile is set to **Private**, not Public. |
| **“Wrong pairing code.”** | Check the 6 digits shown in Settings → Sync on the laptop. If you clicked **New code**, type the new one on the phone. |
| **“Too many wrong codes.”** | Wait one minute, then try again with the current code. |
| **“RollSave on your laptop did not answer in time.”** | Keep the laptop’s RollSave window open (not minimized to a closed app) and try again. A busy or sleeping laptop can miss the 20-second window. |
| **“Make sure both RollSave apps are updated.”** | Install RollSave 1.3.0 on both devices. |
| Laptop says **“No Wi-Fi network found”** | Connect the laptop to Wi-Fi, then reopen RollSave (or leave and re-enter Settings → Sync). |
| It works on one Wi-Fi but not another | Many guest, office or campus networks block devices from talking to each other. Use a home network or a phone hotspot that both devices join. |
| Still stuck | Use a JSON backup instead: **Settings → Your data → Download JSON** on one device, then **Import JSON** on the other. |

## For developers

- Wire format and types: `types/sync.ts`, `lib/sync/schema.ts`.
- Merge logic (pure, tested in the app): `lib/sync/merge.ts`.
- Phone/client flow: `lib/sync/service.ts`, `components/settings/SyncSection.tsx`.
- Laptop server + pairing code: `desktop/main.cjs`; renderer bridge:
  `desktop/preload.cjs`. The incoming-sync handler is registered once in
  `components/providers/AppProviders.tsx` so it works on every screen.
- Android transport: `MainActivity.java` exposes
  `RollSaveAndroid.syncRequest(url, bodyJson, callbackId)`, which performs the
  HTTP POST on a background thread (the WebView page is served from an `https://`
  app-assets origin, so this avoids mixed-content blocks) and calls back into
  `window.__rollsaveAndroidSyncCallback`. In a normal browser the app falls back
  to `fetch`.
- The request is `POST /api/sync` with `{ apiVersion: 1, code, deviceName,
  snapshot }`; the reply is `{ ok: true, apiVersion: 1, server, snapshot }`.
