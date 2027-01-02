# Build the Android APK (step by step)

RollSave can be packaged as a normal Android app. The whole website is packed
inside the APK and loaded from the app's own assets, so the app works with **no
internet, no server and no login**. Your savings stay in the app on that phone.

Since **v1.1.0** the app can also optionally sync both ways with the RollSave
Windows desktop app over your own Wi-Fi (still no cloud or account — see
[SYNC.md](SYNC.md)). **v1.2.0** adds the separate 365-Day Challenge tracker,
including in sync, JSON backups and CSV export. **v1.3.0** lets you save
several times a day and withdraw a spent amount to free its number for later.
The ready-to-install release is
[`RollSave-1.3.0.apk`](https://github.com/belalhossain15/savings_app/releases/latest/download/RollSave-1.3.0.apk)
(download it from the Releases page, or copy a local build to the repository root).

The Android project lives in the `android/` folder of this repository.

---

## 1. One-time setup

1. Install **Android Studio** from <https://developer.android.com/studio> (use the default options — it includes the Android SDK and the JDK).
2. Open the **`android`** folder, not the repository root:
   - In Android Studio: **File → Open…** → choose `D:\SAVING APP\android` → **OK**.
3. Wait for **Gradle Sync** to finish (the first time it downloads libraries, so it needs internet and can take a few minutes). When it is done, the bottom bar says the sync finished without errors.
   - If a banner asks to trust the project or install missing SDK parts, accept the defaults.

> Already opened the repo root by mistake? Use **File → Open…** again and pick the `android` folder.

---

## 2. Build the APK

### Quick build (debug APK — good for testing on your own phone)

1. Menu: **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.
2. Wait for the notification **"APK(s) generated successfully"**.
3. Click **locate** in that notification (or open the folder manually):

   ```
   android\app\build\outputs\apk\debug\app-debug.apk
   ```

### Signed release APK (recommended if you will keep using it)

> **This checkout is already configured for signing.** `android/keystore.properties`
> and `android/keystore/rollsave-release.jks` are picked up automatically by
> `android/app/build.gradle.kts` (both files are local-only and gitignored).
> Running `.\gradlew.bat assembleRelease` — or **Build → Build App Bundle(s) / APK(s) →
> Build APK(s)** in Android Studio — produces a signed
> `android\app\build\outputs\apk\release\app-release.apk`.
> **Back up `android/keystore/` and `android/keystore.properties`** (the passwords are
> also written in `android/keystore/README.txt`): future updates must be signed with the
> same key. If those files are missing, use the wizard below.

1. Menu: **Build → Generate Signed App Bundle / APK…**
2. Choose **APK** → **Next**.
3. Next to *Key store path*: click **Create new…**
   - Pick a folder you will keep (for example `Documents\keys\rollsave.jks`).
   - Choose passwords (at least 6 characters), fill in the certificate details (name, org, country) → **OK**.
4. Enter the key store password, key alias (`rollsave`) and key password → **Next**.
5. Select the **release** Build Variant → **Create** / **Finish**.
6. The finished file is:

   ```
   android\app\build\outputs\apk\release\app-release.apk
   ```

> **Keep the `.jks` file and its passwords safe.** You need the exact same key
> to install future updates over the old app. Never commit it to git.

---

## 3. Install the APK on your phone

Pick whichever is easiest:

- **Copy the file to the phone** (USB cable, Google Drive, Telegram to yourself…), tap it in the Files app, and allow **"Install unknown apps"** when Android asks.
- **USB debugging:** enable *Developer options → USB debugging* on the phone, plug it in, then run:
  ```powershell
  & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r "android\app\build\outputs\apk\release\app-release.apk"
  ```
- **Emulator:** start an emulator in Android Studio (Device Manager) and drag the APK file onto the emulator window.

Open **RollSave** from the app drawer. Done — no server needed.

---

## Updating the app after you change the website

Stop `npm run dev` first, then run:

```powershell
npm run android:sync
```

This rebuilds the static site and copies it into `android/app/src/main/assets`.
Then build the APK again in Android Studio (same steps as above).

If you changed the logo/icons, also run:

```powershell
npm run android:icons
```

### Command-line build (optional)

From the `android` folder:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
.\gradlew.bat assembleDebug assembleRelease
```

Results:

- Debug build (for testing): `android\app\build\outputs\apk\debug\app-debug.apk`
- Signed release build: `android\app\build\outputs\apk\release\app-release.apk`
  (copy it to the repository root as `RollSave-1.3.0.apk`)

> Debug and release builds are signed with different keys, so uninstall a debug
> build before installing the release APK on the same phone.

---

## Syncing with the Windows laptop app

1. Install and open the RollSave desktop app on your laptop
   (`RollSave-Setup-1.3.0.exe`, see [DESKTOP.md](DESKTOP.md)).
2. On the laptop open **Settings → Sync laptop & phone** and note the Wi-Fi
   address and 6-digit pairing code.
3. On the phone open **Settings → Sync laptop & phone**, type that address (for
   example `192.168.0.5:47810`) and the code, then tap **Sync now**. Both devices
   must be on the same Wi-Fi.

The phone remembers the address and code for next time. Full details, conflict
rules and troubleshooting are in **[SYNC.md](SYNC.md)**.

> The app declares Android's `INTERNET` permission and allows cleartext HTTP for
> this optional LAN sync only. The WebView page itself is served from
> `https://appassets.androidplatform.net`, so the actual POST is made by a small
> native bridge (`RollSaveAndroid.syncRequest`) in `MainActivity.java` to avoid
> mixed-content blocking. Release builds keep WebView debugging disabled.

---

## Good to know

- **Your data:** rolls, savings, audit log and settings are stored inside the app (`https://appassets.androidplatform.net` WebView storage). Uninstalling the app or clearing its storage removes them — use **Settings → Your data → Download JSON** for backups (saved to `Downloads/RollSave/`).
- **Backups & exports:** "Download JSON/CSV" and "Choose backup file" work inside the app through a small native bridge (`lib/data/download.ts` + `MainActivity.java`).
- **Laptop sync:** the phone connects to the laptop's local Wi-Fi address (`http://<laptop-ip>:47810`) while the desktop app is open. Nothing is sent to the internet; if the laptop is not reachable, use JSON backups instead. On an Android emulator, the host machine is normally at `10.0.2.2`, but using the laptop's real Wi-Fi address is the most reliable test.
- **Changing the name or package:** app label is in `android/app/src/main/res/values/strings.xml`; package/`applicationId` is in `android/app/build.gradle.kts` and `MainActivity.java`.
- **Built-in web assets are not in git:** `android/app/src/main/assets/` holds generated files (ignored by git). Run `npm run android:sync` once after cloning, or whenever the web app changes.
