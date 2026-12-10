# SplitHouse

Personal Android app, single user (Francis), to split monthly rent and utilities with housemates and send each person their breakdown on WhatsApp. November 2026 is a dry run next to the Google Sheet; v1 goes live for 1 December 2026, with all data deleted and the real household entered through First run.

## Read first (split-house-app-docs)
The docs are a separate private repo, split-house-app-docs. Where it is cloned on disk is not fixed: find the local clone and read the docs there, and if you can't find it, ask Francis where it is. The paths below start at that repo's root. Older text, inside the docs and in Claude's memory too, says `docs/...`: read that as a path from the docs repo's root.
- plans/implementation-plan.md: the phased build plan and the per-screen working rules.
- SplitHouse — Data Model.md and Tech Stack.md (Oct 15, 2026): these win over older text elsewhere.
- SplitHouse — gluestack v5 theme and screen mapping.md: the gluestack component for each screen.
- SplitHouse — Design Brief.md: product rules and screens. Its "Decisions made in design" section overrides earlier text in it.
If two docs disagree, stop and ask instead of choosing.

Short references in code comments all point into split-house-app-docs: "screen mapping doc" is SplitHouse — gluestack v5 theme and screen mapping.md; `<Name>.dc.html` and "the board" are under design/source/; "design handover" is design/ (config.ts, global.css); IDs like V63, F25, R9 or B12 are rows in plans/design-deviations.md; "dry-run log D5" is a row in plans/dry-run-log.md (D IDs also exist in the deviations, so always write "dry-run log" for these); step numbers like 13B.3 or "plan 2.15" are in plans/implementation-plan.md. `SPH-<n>` is the GitHub issue `[SPH-<n>]` on this repo.

## Layout
- backend/  Next.js route handlers on Vercel, Prisma, Better Auth. Neon Postgres. Layers: route file (controller: session, call a service, return JSON) -> `src/services/` (reads the database, calls pure code) -> `src/lib/` (pure functions: split engine, builders, helpers). No repository layer. Older files that query the database still sit in `lib/` and move when touched.
- app/      Expo (React Native) Android app, NativeWind, gluestack-ui v5.
- shared/   @splithouse/shared, source-only TypeScript imported by both backend and app (npm workspaces; install once at the repo root). Holds the zod schemas (household config, settings, primitives), the API request/response schemas in `shared/src/api/` with types inferred from them, and the pure helpers (money, month, date). Only pure code: no React, Expo, Node or Prisma imports. Code goes here only if both sides need it or it defines the API contract (display formatters for money, months and dates count: they live here even when only the backend calls them, because the backend writes the display text); helpers that exist for one UI control (for example the money text input parsing in `app/src/lib/money-input.ts`) stay in app/. The split engine is not here: it stays in backend/ only.
- split-house-app-docs  Not in this repo (see "Read first"). Design and decision docs, including the design boards (the design master) and plans/. To search them with Grep or Glob, pass the local clone's folder as the path.
- assets-old/  Local only, gitignored, never commit. Old spreadsheet, a real utilities bill PDF (sample for testing the bill parser) and the app icon pack. The bill holds personal data: never print its contents into logs, docs or commits, and never copy these files into tracked folders. Copy only the icon pack images you need into app/assets.

## Names
App SplitHouse, repo split-house-app, Android package com.splithouse.app, scheme splithouse, Expo slug split-house-app, Vercel project split-house-api.

## Rules that must hold
- Money is integer cents, SGD, shown with 2 decimals. Every person except Francis is rounded to the nearest cent; Francis gets the remainder.
- Every endpoint's request and response schemas live in `shared/src/api/` and both sides import them. Never redefine an API type in backend/ or app/. Backend tests assert real responses parse with the shared schema.
- One split engine: a pure function in backend/ only. The app never calculates splits; Add charge and Household previews call preview endpoints. Unit tests use the Nov 2026 fixtures in the Data Model doc.
- Household settings are versions with a starts-from month, and an edit always starts next month, the month after the current one (the first setup version is the exception). A version is immutable once a month has opened using it; until then, more edits for that month are added to it. Charges are created with their amounts stored and are never recalculated. Fix history with correction charges.
- Message templates are not versioned: the text, per-person versions, line labels and section titles live in one current record, and a save applies immediately to every message not yet sent. What was sent stays stored on its `MessageEvent`.
- Payments are paid fields on the Charge. No carry-over of short payments.
- WhatsApp: text-only wa.me chats, opened by Francis one at a time. Never send anything automatically. Record a message or nudge once Francis confirms it went out ("Yes, it was sent" in the sent check after returning from WhatsApp); "Not yet" records nothing.
- Online only. When the backend can't be reached, show the blocking "Can't reach the server" prompt with Retry. The free database sleeps after 5 minutes idle, so cold starts are normal.
- Auth: Better Auth, Google sign-in with a native ID token, sessions in Postgres, only ALLOWED_EMAIL may sign in. Keep cookie caching off so revoking a session is immediate.
- UI: token classes only, never hex values. Labels sit above fields (FormControl). Lucide icons, Manrope, light and dark themes, 44px minimum touch targets. gluestack components are copied into the repo. Custom pieces: bottom navigation bar, segmented control, single-select chips, person color swatches, per-person split bar.
- Never use Expo Go. Use a development build.
- Secrets: never commit .env files, keystores or credentials.json. Keep a .env.example with names only.
- Production schema resets: `prisma migrate reset`, `prisma db push --force-reset`, or anything else that drops and recreates the `public` schema on production, removes the backup's read-only role's access to it, and the weekly Backup then fails with `permission denied for schema public`. Before running one on production, stop and tell the user. After one, the role's grants must be applied again (Account Setup Guide, section 9) and Backup run by hand from the Actions tab to confirm it passes.

## Public-repo hygiene
This repo may become public as a portfolio piece.
- In code, tests, seed data, comments, commit messages and README, use fictional placeholder names and sample amounts that keep the same roles and rules as the Data Model fixtures. Never real names, phone numbers, addresses, account numbers or real rent figures. The real household lives only in the database.
- The docs use role names (Primary tenant, Tenant 1, Tenant 2) and sample amounts. They are in their own private repo now, but their older versions stay in this repo's git history; keep real names and figures out of code and every tracked file.
- Never commit to this repo anything from split-house-app-docs or assets-old/, .env files, keystores, credentials.json or connection strings.

## Versions
Check current docs before using Expo SDK, gluestack v5, NativeWind, Prisma, Better Auth and Next.js. Don't rely on memory for setup steps or APIs.

## Windows notes
Developer is on Windows using bash as the terminal, on a personal device.

## Setup and spike: done
Scaffolding the backend and app and the gluestack v5 spike are finished (findings in "SplitHouse — gluestack v5 spike findings.md" in split-house-app-docs). Ignore the old "first tasks" list.

## Build order
Follow plans/implementation-plan.md in split-house-app-docs, phase by phase (Phase 0 to Phase 16), and the working rules (the loop) at the top of that file. Stop for Francis's review after each screen.

## Working agreements
Don't commit or push unless asked, in either repo. Docs, plans/ included, are committed only to split-house-app-docs, never copied into this repo. A request to commit code does not cover the docs repo. In both repos, when staging, add files by explicit path, and never use `git add -A`, `git add .` or `git commit -a`. Flag any conflict between docs or any decision you want to change before acting on it.

## Release flow
- `main` is integration: step PRs merge into it freely and only get Vercel preview deployments.
- `release` is what production runs: Vercel's production branch tracks it, and the APK on the phone is built from a `release` checkout.
- `release` only fast-forwards to `main` with `git push origin origin/main:release`. No PRs into it, no commits made on it, never a force push. A fix, even an urgent one, goes through `main`.
- EAS Update (`app/README.md`, "Updates without a build"): the `production` channel is published only from a clean `release` checkout, same as the APK. The `preview` channel (staging) is published from a clean `main`.
## Code comments
Document exported functions, types and interfaces with JSDoc (`/** ... */`, with `@param`, `@returns` and `@throws` where they apply), not `//` header comments, so the contract shows on hover for consumers. Use `//` only for short inline notes inside a body.
