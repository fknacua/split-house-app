# SplitHouse — Account Setup Guide

Oct 15, 2026 · @Francis · Draft v0

## Status and purpose

This guide walks through every account and setting you need before the build starts: GitHub, Neon, Google Cloud, Expo/EAS and Vercel. It follows the Tech Stack and Data Model docs. Cloud dashboards change their layouts, so if a button has moved, go by the name of the setting.

Steps marked **[Claude Code]** are done in the project itself during the build, not by hand.

## Names (decided)

They get used in several places, and the package name cannot change later without redoing the Google setup. The app is called SplitHouse.

| Item | Value | Used in |
| --- | --- | --- |
| App name | `SplitHouse` | Google consent screen, app display name |
| Repo name | `split-house-app` | GitHub, Vercel |
| Android package name | `com.splithouse.app` | Expo `app.json`, Google Android client |
| App scheme | `splithouse` | Expo `app.json`, Better Auth trusted origins |
| Vercel project name | `split-house-api` | Gives the URL `split-house-api.vercel.app` |

## Two phases

- **Phase A, now, no code needed:** GitHub, Neon, Google Cloud project and Web client, Expo account.
- **Phase B, after the project is scaffolded:** Vercel project, first Android build, signing key, Google Android client.

## Phase A

Done on Oct 15, 2026: GitHub, Neon, Google Cloud and Expo.

### 1. GitHub (private monorepo)

1. **Keep the project outside OneDrive** (done). OneDrive tries to sync `node_modules` and `.git` and will slow down or break. The repo lives at the project folder.
2. On github.com, create a new repository named `split-house-app`. Choose **Private** and leave "Add a README", `.gitignore` and licence unticked.
3. In VS Code, open the project folder and run these in the terminal:
   ```powershell
   git init -b main
   ```
4. Create a `.gitignore` with at least:
   ```
   node_modules/
   .env
   .env.*
   .next/
   .expo/
   *.keystore
   *.jks
   credentials.json
   ```
5. Commit and push:
   ```powershell
   git add .
   git commit -m "Add docs"
   git remote add origin https://github.com/<your-username>/split-house-app.git
   git push -u origin main
   ```
6. The repo layout is:
   ```
   split-house-app/
     CLAUDE.md
     docs/
     backend/     (Next.js, Prisma, Better Auth)
     app/         (Expo, gluestack)
   ```
   **[Claude Code]** creates `backend/` and `app/`.

### 2. Neon (database)

1. Go to neon.com and sign up (signing in with GitHub is fine).
2. Create a project named `split-house`. Choose the **AWS Singapore** region to be close to you, and the default Postgres version.
3. Neon creates a root branch named `production` (the console default; it is called `main` only when created from the CLI). Create a second branch named `dev` from it: **Branches**, **New branch**, name `dev`, **Auto-delete: Never**, parent `production`, **Branch data and schema**. Use `production` for the deployed app and `dev` for local development, so testing never touches real data. The free plan archives branches that sit inactive, and they wake when used.
4. For each branch, click **Connect** and copy two strings:
   - the **pooled** string (turn the "Connection pooling" toggle on; the host contains `-pooler`). The deployed app uses this one.
   - the **direct** string (toggle off). Prisma migrations use this one.
5. Keep all four strings in your password manager. You will paste them into `.env` files and Vercel later. Never commit them.
6. Free plan facts to know: 1 GB storage, compute sleeps after 5 minutes idle (the first request after that is slow, which the Retry prompt covers), and only a 6-hour restore window. Backups are a separate task (see the end).

### 3. Google Cloud (sign-in)

1. Go to console.cloud.google.com, signed in with the Google account you will use to sign in to the app.
2. Create a new project named `split-house`.
3. Open **Google Auth Platform** (search for it in the top bar) and click **Get started**:
   - **App name:** SplitHouse. **Support email:** your email.
   - **Audience:** External.
   - **Contact email:** your email. Accept the terms and create.
4. Go to **Audience** and keep the publishing status as **Testing**. Under **Test users**, add your own Google account. Only listed accounts can sign in while the app is in Testing, which is a second lock on top of the backend's email check. Google shows a "Google hasn't verified this app" warning the first time. Continue past it.
5. Go to **Clients**, then **Create client**:
   - **Application type:** Web application. **Name:** `SplitHouse backend`.
   - **Authorized redirect URIs:** add `http://localhost:3000/api/auth/callback/google` now. After Vercel exists (Phase B), also add `https://split-house-api.vercel.app/api/auth/callback/google`. These matter only for the browser-based fallback, but they cost nothing.
   - Create, then copy the **Client ID** and **Client secret** into your password manager.
6. The Android client is created in Phase B, after you have the signing key's SHA-1.

### 4. Expo / EAS (app builds)

1. Go to expo.dev and sign up. Note your username.
2. In the VS Code terminal install the CLI and log in:
   ```powershell
   npm install -g eas-cli
   eas login
   ```
3. If `eas login` fails with `self-signed certificate in certificate chain`, your network inspects HTTPS. Run `set NODE_USE_SYSTEM_CA=1` (Command Prompt) or `$env:NODE_USE_SYSTEM_CA=1` (PowerShell) first, and `setx NODE_USE_SYSTEM_CA 1` to make it permanent. Never disable certificate checks.
4. The Expo free plan gives 15 Android builds a month, in a low-priority queue, so a build can wait a while. Plan builds sparingly: a new build is needed only when a native dependency changes, not for normal code changes.

## Phase B (after Claude Code scaffolds `app/` and `backend/`)

### 5. Vercel (backend hosting)

1. In the Vercel dashboard, click **Add New**, then **Project**, and import `split-house-app` from GitHub. Your account is a personal (Hobby) one, so the personal GitHub repo works.
2. Before you deploy, click **Edit** next to **Root Directory** and choose `backend`. Framework preset should detect Next.js.
3. Set the project name to `split-house-api`.
4. Add the environment variables (see the table below) for **Production**.
5. In **Settings, Functions**, set the function region to **Singapore (sin1)** so the backend sits next to Neon. If the region option is not offered on your plan, leave the default and tell me, because it only affects speed.
6. Deploy. The production URL is `https://split-house-api.vercel.app`. Use this URL in the app. Preview deployment URLs are protected by Vercel login by default, so the app should never point at them.
7. Hobby plan notes: personal, non-commercial use only (this fits), 100 deployments a day, and no org-owned repos. Over-limit features pause for 30 days instead of billing you.
8. Optional: every push to `main` builds the backend even when only `app/` changed. That is harmless, so ignore it.

### 6. First Android build and the signing key

1. **[Claude Code]** sets up `eas.json` with a `development` profile (development client, internal distribution, APK) and a `preview` profile (APK), and sets the package name from the table above.
2. You run `eas build -p android --profile development` in `app/`. When EAS asks to generate a keystore, say **yes** and let it generate one.
3. When the build finishes, open the APK link from the build page on your phone, allow installs from your browser, and install.
4. Back up the keystore: run `eas credentials`, choose Android, and use the option to download credentials to `credentials.json`. Store the file and its passwords in your password manager. **Never commit it.** It is in `.gitignore` already.
5. Get the **SHA-1**: in `eas credentials`, view the Android keystore details, which list the SHA-1 fingerprint. If it is not shown, tell me and we will read it from the downloaded keystore instead.
6. What happens if the keystore is lost: a new build with a different key cannot be installed over the old app, and Google sign-in stops working until you add the new SHA-1. Since your data lives on the server, the fix is to uninstall, reinstall and sign in again. So the stakes are low, but back it up anyway.

### 7. Google Android client

1. In Google Auth Platform, **Clients**, **Create client**:
   - **Application type:** Android. **Name:** `SplitHouse Android`.
   - **Package name:** `com.splithouse.app`. **SHA-1:** from step 6.
2. Create. There is nothing to copy from this client. Google matches the app by package name and signing key.
3. The app's sign-in library needs the **Web** client ID (from step 3) as its `webClientId`. The backend verifies ID tokens against that same Web client ID.

## Phase C (before go-live)

### 8. Cloudflare R2 (backup bucket)

The weekly backup job (implementation plan Phase 16) puts an encrypted database dump here. The dump includes the stored bill files, so the bucket stays private.

1. **Turn on R2.** In the Cloudflare dashboard, go to **Storage & databases**, then **R2**, then **Overview**, and complete the checkout flow to add an R2 subscription. You can't create R2 API tokens until this is done. The free tier covers this app: 10 GB of Standard storage, 1 million writes and 10 million reads a month, and no egress charges, so restores are free. If checkout asks for a card, that's expected. Cloudflare has no hard spending cap, but a weekly dump of a database under 1 GB is far below the free tier.
2. **Turn on two-factor authentication** for the Cloudflare account (**My Profile**, **Authentication**) if it isn't on already.
3. **Create the bucket.** In **R2**, click **Create bucket**:
   - **Name:** `split-house-backups`.
   - **Location:** leave the jurisdiction as default (not EU or FedRAMP). A jurisdiction bucket only works through its own endpoint. An Asia-Pacific location hint is fine.
   - **Default storage class:** **Standard**. Infrequent Access isn't covered by the free tier and charges a 30-day minimum.
4. **Keep it private.** In the bucket's **Settings**, check that **Public access** (the `r2.dev` URL) shows **Disabled**, and don't add a custom domain.
5. **Object lifecycle rules:** leave them alone. The backup job keeps the last 8 dumps and deletes older ones only after a new upload succeeds. A time-based expiry rule would also delete the last good backups if the job stopped working without anyone noticing. Keep the default rule that clears incomplete multipart uploads after 7 days.
6. **Create the API token.** In **R2**, go to **Manage API tokens** (on the R2 overview page), then **Create Account API token**. Choose an Account token, not a User token, so it isn't tied to your login:
   - **Token name:** `split-house-backup-job`.
   - **Permissions:** **Object Read & Write**. This is the lowest level that can upload. R2 has no write-without-delete option, and the job needs delete to prune old dumps anyway.
   - **Specify bucket(s):** **Apply to specific buckets only**, then `split-house-backups`.
   - **TTL:** forever. If you set an expiry, the backups stop when it runs out.
   - Create it.
7. **Copy the credentials straight into your password manager.** The secret is shown only once:
   - **Access Key ID**
   - **Secret Access Key**
   - **Endpoint** for S3 clients: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` (your account ID is on the R2 overview page)

   If the page also shows a **Token value**, the backup job doesn't use it.
8. **Create the backup passphrase.** In your password manager, add a new entry (for example "SplitHouse backup passphrase"), let its generator fill in a random password of 32 or more characters, and save it. Without a password manager, run `openssl rand -base64 32` in the bash terminal and use the string it prints. Keep it somewhere private outside the repo, with a second copy that isn't on this PC (on paper is fine), and never in the project folder or a `.env` file. That's all for now. Later, in step 16.2, you copy it from this entry into GitHub as `BACKUP_PASSPHRASE`, and the backup job uses it to encrypt each dump. GitHub never shows a secret again once it's saved, so this entry is the only copy you can read back. You need it to decrypt a backup when you restore, so don't lose it.
9. **Stop there.** These values later go into the repo's GitHub Actions secrets as `BACKUP_BUCKET` (`split-house-backups`), `BACKUP_ENDPOINT`, `BACKUP_ACCESS_KEY_ID`, `BACKUP_SECRET_ACCESS_KEY` and `BACKUP_PASSPHRASE` (section 9). Never paste them into a file in the repo.

### 9. Backup job secrets (Neon read-only role and GitHub)

The backup job reads the production database with a role that can only read, so a leaked secret can't change or delete data. Neon's console creates roles with full rights, so this one is made with SQL. Roles belong to a branch, and only the `production` branch needs it.

1. **Find two names in your production direct string** (from section 2, in your password manager). It looks like `postgresql://<OWNER_ROLE>:<password>@<HOST>/<DATABASE>?sslmode=require&channel_binding=require`. Note the owner role (usually `neondb_owner`), the host (no `-pooler` in it) and the database name (usually `neondb`).
2. **Make the role's password.** In your password manager, add an entry "SplitHouse backup DB role" and generate a 32-character password with **letters and digits only**. Symbols such as `@`, `:`, `/` or `#` break a connection string. Neon needs at least 60 bits of entropy, and 32 letters and digits give far more.
3. **Create the role.** In the Neon console, open the `split-house` project, pick the **production** branch, open **SQL Editor** and choose the database from step 1. Paste this, replacing `<password>` with step 2's password (keep the quotes), and `neondb` and `neondb_owner` if yours differ, then run it:

   ```sql
   CREATE ROLE split_house_backup WITH LOGIN PASSWORD '<password>';
   GRANT CONNECT ON DATABASE neondb TO split_house_backup;
   GRANT USAGE ON SCHEMA public TO split_house_backup;
   GRANT SELECT ON ALL TABLES IN SCHEMA public TO split_house_backup;
   ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT ON TABLES TO split_house_backup;
   ```

   A name with a hyphen in it (for example a database `split-house` or an owner `split-house_owner`) must be written in double quotes, such as `"split-house"`, or the SQL fails. The last line covers tables that later migrations add. The schema has no sequences, so none need a grant. Afterwards, clear the editor so the password doesn't stay in the query history. If Neon keeps a history list, delete that query from it.
4. **Check it.** In the same SQL Editor, run:

   ```sql
   SELECT has_table_privilege('split_house_backup', 'public.charge', 'SELECT') AS can_read,
          has_table_privilege('split_house_backup', 'public.charge', 'INSERT') AS can_write;
   ```

   You should see `can_read` true and `can_write` false.
5. **Build its connection string** by hand, in the same password manager entry: `postgresql://split_house_backup:<password>@<HOST>/<DATABASE>?sslmode=require&channel_binding=require`, with the host and database from step 1. Use the direct host, not the pooled one.
6. **Add the GitHub secrets.** On github.com, open the repo, then **Settings**, **Secrets and variables**, **Actions**, **New repository secret**, once for each:

   | Secret | Value |
   | --- | --- |
   | `NEON_DIRECT_URL` | The connection string from step 5 |
   | `BACKUP_PASSPHRASE` | The passphrase from section 8, step 8 |
   | `BACKUP_BUCKET` | `split-house-backups` |
   | `BACKUP_ENDPOINT` | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` from section 8, step 7 |
   | `BACKUP_ACCESS_KEY_ID` | The R2 Access Key ID |
   | `BACKUP_SECRET_ACCESS_KEY` | The R2 Secret Access Key |

   Paste each value with no spaces or line breaks before or after it. GitHub never shows a secret again, so the password manager stays the copy you can read.
7. **If the production database is ever rebuilt** (a new production branch or a reset that drops the tables), run step 3 again there and update `NEON_DIRECT_URL` if the host or password changed. Otherwise the backup job fails with "permission denied".

## Environment variables

| Variable | Value | Where it goes |
| --- | --- | --- |
| `DATABASE_URL` | Neon **pooled** string | Vercel (Production), `backend/.env` (use the `dev` branch string locally) |
| `DIRECT_URL` | Neon **direct** string | Same places; used for migrations |
| `BETTER_AUTH_SECRET` | A long random string (generate with `openssl rand -base64 32` or a password manager) | Same places; use a different value locally |
| `BETTER_AUTH_URL` | `https://split-house-api.vercel.app` (locally `http://localhost:3000`) | Same places |
| `GOOGLE_CLIENT_ID` | Web client ID | Same places |
| `GOOGLE_CLIENT_SECRET` | Web client secret | Same places |
| `ALLOWED_EMAIL` | Your Google account email | Same places |

In the app there are no secrets. The Web client ID is public and goes in the app config, along with the backend URL. **[Claude Code]** wires all of this.

## Order of operations

1. Decide the names.
2. GitHub: move the folder, create the private repo, push.
3. Neon: project, `dev` branch, four connection strings.
4. Google Cloud: project, consent screen in Testing, test user, Web client.
5. Expo: account and `eas login`.
6. **[Claude Code]** scaffolds `backend/` and `app/` and runs the gluestack spike.
7. Vercel: import, root directory, env vars, region, deploy.
8. EAS development build, install on your phone, back up the keystore, get the SHA-1.
9. Google Android client.
10. **[Claude Code]** connects sign-in end to end.

## Still to do later

- **Backups:** storage decided (Cloudflare R2, section 8), secrets in section 9. The scheduled `pg_dump` job is Phase 16 of the implementation plan.
- **Phone install:** keep the APK link somewhere easy to reach for a new phone.
