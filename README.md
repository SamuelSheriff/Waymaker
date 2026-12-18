# Waymaker

A quiet, personal tracker for the things you are walking toward.

Set a **purchase**, a **habit**, or a **project**. Log progress, break work into steps, pin reminders, and think on a drawing board. Powered by Supabase sync with offline-first local storage and PWA installability.

## Features

- Three mark types: save toward a thing, show up for a habit, or walk a project in steps
- Home “today” list for habits, reminders, and next project steps
- Wellness check-ins for water, sleep, steps, intentions, mood, and journaling
- Finance workspace for assets, liabilities, transactions, and net worth
- Task list with due dates, Mark links, and in-app reminders
- Daily original quotes with saved favorites, plus a local memory-match game
- Supabase cloud sync with offline-first local storage (demo data is opt-in, not auto-seeded into new accounts)
- Drawing board with touch-friendly connections and a way to turn brainstorms into project Marks
- Pulse view for streaks, check-ins, and progress by kind
- Finance and wellness trend charts, alongside the 14-day Pulse chart
- Browser notifications while Waymaker is open (closed-app delivery requires push infrastructure)
- Account controls for display name, password, session revocation, notification testing, and privacy-conscious backup export
- Installable as a standalone app (PWA)

### Closed-app push reminders

Closed-app reminders require additional hosted setup; browser-only reminders still work without it.

1. Run `supabase/push_notifications.sql` once in the hosted Supabase SQL Editor. It is safe to rerun.
2. Generate a VAPID key pair with `npx web-push generate-vapid-keys`. Keep the private key secret; never commit it.
3. Set `VITE_WEB_PUSH_PUBLIC_KEY` to the public key in the app hosting environment.
4. Deploy with `npx supabase functions deploy waymaker-send-reminders --project-ref <project-ref>`. Configure the Edge Function secrets `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (a `mailto:` contact), and a random `PUSH_CRON_SECRET` in the Supabase Dashboard. Supabase supplies its URL and service-role key to Edge Functions.
5. Schedule a POST to the deployed function once per minute with `Authorization: Bearer <PUSH_CRON_SECRET>`. The function config disables JWT verification, so this secret must be strong and private.
6. Sign in, open Account on each device, and enable push reminders. iPhone/iPad users must first install Waymaker to the Home Screen and allow notifications.

Push notification text is generic to avoid exposing task or goal details on a locked screen. The settings page keeps push enablement separate from the local test notification.

## Run locally

```bash
npm install
npm run dev
```

Then open the URL printed in the terminal (port 8080).

```bash
npm run build      # production build
npm run typecheck  # TypeScript
```

## Configuration

Supabase defaults are included for the current project. To point the app at a different Supabase project, set:

```bash
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

Apply `supabase_schema.sql` to your Supabase project to create the expected tables/RLS policies.
If you already applied an earlier version, rerun it to add the task-sync table and quote favorites column.

### A note on the template scaffolding

This workspace ships with generic auth/database helpers (`src/lib/auth/*`, `src/lib/db.ts`, `migrations/`, and the `db:migrate` script). Waymaker's account, sync, and data flows run entirely through Supabase from the client (`src/lib/supabase.ts`, `src/lib/sync.ts`, `src/lib/store.ts`); the generic helpers are unused template infrastructure and can be ignored. They are intentionally left in place because the app-builder platform relies on parts of that scaffold.

## Stack

React 19, TanStack Start / Router, Tailwind v4, Supabase, Zustand, Recharts, Vaul drawers.

