# Sai Srinivasa Automobiles — Owner Android APK Build Guide

This standalone Android project opens the private Owner Login (`/owner-login.html`) and Owner Dashboard without exposing owner features on the public customer website.

## Why a native Android WebView wrapper instead of TWA?
- A **Trusted Web Activity (TWA)** requires publishing a `manifest.json` targeting `/owner-login.html` and hosting `/.well-known/assetlinks.json` on the public site, which mixes the public customer website with the private owner app.
- A **native Android WebView wrapper** keeps the two experiences completely separate, hides the browser address bar, locks navigation to your HTTPS owner host, uses your business logo as the launcher icon, and contains zero hardcoded passwords or API keys.

## Important note
This environment does not include the Android SDK, JDK, Gradle, or `keytool`, so a signed `.apk` binary must be compiled on a machine with Android Studio (or JDK 17 + Android SDK).

## Step 1: Configure the production URL
Edit `gradle.properties` and update `OWNER_APP_URL` if you connect a custom domain:
```properties
OWNER_APP_URL=https://ais-pre-xc772fdmkgzlzjnpbg2nke-864463143565.asia-east1.run.app/owner-login.html
```

## Step 2: Generate a release signing key (keep private!)
Run once inside `android-owner-app/`:
```bash
keytool -genkeypair -v -keystore owner-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias owner
```
Create `android-owner-app/keystore.properties` (already ignored by `.gitignore` — never commit it to GitHub):
```properties
storeFile=owner-release.jks
storePassword=YOUR_STORE_PASSWORD
keyAlias=owner
keyPassword=YOUR_KEY_PASSWORD
```
Back up `owner-release.jks` safely. Android requires the same signing key for all future app updates.

## Step 3: Build the signed release APK
- **Option A (Android Studio — easiest):** Open `android-owner-app/` in Android Studio → **Build → Generate Signed Bundle / APK → APK** → select `owner-release.jks` → **release** → **Create**.
- **Option B (Command line with Gradle):**
  ```bash
  gradle assembleRelease
  ```
The signed APK will be output at:
`android-owner-app/app/build/outputs/apk/release/app-release.apk`

## Official launcher icons (already included)
The official Sai Srinivasa Automobiles logo (`#09224A` navy background) is already packaged in `app/src/main/res/`:
- Legacy mipmap icons (`mdpi` through `xxxhdpi`): `mipmap-*/ic_launcher.png`
- Android 8+ adaptive foreground (`432×432`, safe-zone padded): `drawable-xxxhdpi/ic_launcher_foreground.png`
- Adaptive icon definitions: `mipmap-anydpi-v26/ic_launcher.xml`, `mipmap-anydpi-v26/ic_launcher_round.xml`, and `values/colors.xml`

## Step 4: Download, share, and install on Android
1. Copy `app-release.apk` from `android-owner-app/app/build/outputs/apk/release/` and transfer it to your Android phone via **USB cable**, **Google Drive**, or **WhatsApp**.
2. Tap `app-release.apk` on the phone to install.
3. If Android asks for permission, allow **"Install unknown apps"** once for your file manager, browser, or WhatsApp.
4. Open **Sai Srinivasa Owner** from the app drawer and sign in using your existing Supabase owner credentials (no passwords or secrets are bundled inside the APK).
5. **Security note:** Keep the APK private for the owner only — never link it publicly on the customer website.

