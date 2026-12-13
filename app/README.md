# SplitHouse app

Expo (React Native) Android app, NativeWind, gluestack-ui v5. Never use Expo Go: this app runs in a development build.

## Environment

Set this up before running the app. Copy `.env.example` to `.env.local` (never committed) and fill in the values:

- `EXPO_PUBLIC_BACKEND_URL`: the backend the app sends its requests to. The app throws at launch if it is missing.
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`: the Google OAuth Web client ID (not the Android one), used by the sign-in screen.

`EXPO_PUBLIC_*` values are baked in at bundle time, so after changing one, restart Metro with `npx expo start --dev-client -c`. A reload is not enough.

## Choosing a backend

`EXPO_PUBLIC_BACKEND_URL` is the only thing that decides which backend the app talks to.

- **Deployed backend:** the `https://` address of the Vercel project.
- **Backend on your computer:** `http://<PC-LAN-IP>:3000`, using your computer's IPv4 address from `ipconfig`. It is not the phone's IP, and `localhost` does not work because on the phone it means the phone itself. The address can change, so check it each session. A stale address shows up as "Sign-in failed".

Running the backend itself is covered in the backend README. When using a backend on your computer, `EXPO_PUBLIC_BACKEND_URL` must hold the same value as the backend's `BETTER_AUTH_URL`; see [Keeping the two env files in sync](../README.md#keeping-the-two-env-files-in-sync).

## Run on a phone (development build, LAN mode)

1. Install the development build APK on the phone once (`eas build --profile development --platform android`, then install the APK). Rebuild only when native dependencies change.
2. Put the phone and the computer on the same Wi-Fi network.
3. From `app/`, start Metro for the dev client:

   ```bash
   npx expo start --dev-client
   ```

4. Open the SplitHouse dev build on the phone. It lists the Metro server on the LAN, or scan the QR code shown in the terminal.

If the phone cannot connect:

- Allow Node.js through Windows Firewall for private networks (the first run asks for this).
- Check that the Wi-Fi network is set to "Private" on Windows and that it has no client isolation (guest networks often do).
- Fallback: `npx expo start --dev-client --tunnel` (slower, works across networks).

## Build variants

`APP_VARIANT` (set per profile in `eas.json`, and by the npm start scripts) picks the package, so each variant installs next to the others:

| EAS profile | App name | Package | Backend (`EXPO_PUBLIC_BACKEND_URL` in the EAS environment) | Built from |
|---|---|---|---|---|
| `development` | SplitHouse Dev | `com.splithouse.app.dev` | `app/.env.local` (Metro) | Any branch |
| `preview` | SplitHouse Staging | `com.splithouse.app.preview` | The Vercel preview deployment of `main` (its stable branch URL) | A clean `main` checkout |
| `production` | SplitHouse | `com.splithouse.app` | `https://split-house-api.vercel.app` | A clean `release` checkout |

The staging app lets a change on `main` be tried on the phone before `release` moves forward. Its backend uses its own Neon branch, never production data. Account setup (Neon branch, Vercel preview variables and protection, Google Android client, EAS `preview` environment) is in the Account Setup Guide, "Staging" section, in split-house-app-docs.

To refresh staging after merges to `main`:

1. Only if `main` has a migration staging doesn't: put the staging branch's pooled and direct connection strings in `backend/.env.staging` as `DATABASE_URL` and `DIRECT_URL`, run `DOTENV_CONFIG_PATH=.env.staging npx prisma migrate deploy` from `backend/`, then delete `.env.staging`.
2. Vercel redeploys the preview on every push to `main`, so backend changes need nothing more.
3. Only if the app changed: from a clean `main` checkout, publish an update (below). Build a new APK with `eas build --profile preview` from `app/` only when the change needs one.

### Updates without a build (EAS Update)

The staging and production apps take JavaScript-only changes over the air with `expo-updates`. Each build profile in `eas.json` has its own channel: `preview` for SplitHouse Staging, `production` for SplitHouse. The dev build has updates off and loads from Metro. An app checks for an update on launch and applies it on the **next** launch, so a published update shows on the second launch.

Run these from `app/`. The npm scripts set `APP_VARIANT` and the matching EAS environment, so the update gets the same variant and `EXPO_PUBLIC_*` values as the APK it targets:

| Target | Check out | Command |
|---|---|---|
| SplitHouse Staging | A clean `main` | `npm run update-preview -- --message "SPH-<n>: what changed"` |
| SplitHouse | A clean `release`, after it has fast-forwarded to `main` | `npm run update-production -- --message "SPH-<n>: what changed"` |

Production follows the same rule as its APK: publish to the `production` channel only from `release`, never from `main` or a feature branch.

Both scripts first run `scripts/check-update-runtime.mjs`, which compares this checkout's runtime version with the latest finished EAS build of the same profile. If they differ, or that build predates `expo-updates`, it stops with "Not published" instead of publishing an update no installed APK would take: build a new APK instead.

**When a build is still needed.** `runtimeVersion` uses the `fingerprint` policy: a hash of the native code and the native parts of `app.config.ts` (package, name, icons, plugins, permissions). An update only reaches an APK with the same fingerprint, so if the native side changed, the update is published but no installed app takes it. Build a new APK when a change:

- adds, removes or upgrades a package with native code (`npx expo install ...`), including an Expo SDK upgrade;
- changes `app.config.ts` beyond JS-only values (plugins, permissions, icons, splash, package, name);
- changes `eas.json` build settings, such as the channel.

`fingerprint.config.js` leaves `package.json` scripts out of the fingerprint, so editing a script doesn't need a build. If a script ever changes native output (a `postinstall` that patches native code, say), build after changing it.

`npx expo-updates fingerprint:generate --platform android` (with `APP_VARIANT` set as in the script) prints the fingerprint, to compare with the build's runtime version on expo.dev.

**Rolling back.** Either publish a fixed update, or run `npx eas-cli update:rollback` and choose the channel's branch: it republishes an earlier update or rolls back to the one embedded in the APK. Apps pick up the rollback the same way, on the second launch.

## Checks

```bash
npx tsc --noEmit   # about 21 known errors inside src/components/ui/*
npm run lint
```
