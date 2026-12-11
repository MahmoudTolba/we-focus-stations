# WE Focus Stations

Web app supporting the three-station (digital / movement / written) science
lesson at WE Applied Technology School, South Sinai (HP IDEA Phase 2).
Classroom activities stay physical; the site prepares sessions, runs the
central timer, collects answers/scores, and reports the four KPIs.
Product source of truth: `docs/SRS.md`. Project rules: `AGENTS.md`.

## Stack

Next.js (App Router) + React + strict TypeScript + Tailwind CSS, Supabase
(Postgres, Auth, Storage, Realtime, RLS), next-intl (Arabic RTL default,
English LTR), Vitest + Playwright.

## Setup

Prerequisites: Node.js 20+ LTS, npm, the Supabase CLI
(`npm i -g supabase` or `npx supabase`), and a Supabase project.

```powershell
npm install
Copy-Item .env.example .env.local   # then fill in real values (never commit .env.local)
```

Environment variables (placeholders only in `.env.example`):

| Variable | Where to get it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API (anon/public key) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API (server-only secret; never expose to the browser) |
| `BACKUP_DATABASE_URL` | Only for `scripts/backup.mjs`; set temporarily in your shell |

Database:

```powershell
npx supabase link --project-ref <ref>
npx supabase db push          # applies supabase/migrations/*.sql in order
npm run db:types              # regenerates src/types/database.ts from the LINKED remote project (UTF-8, no BOM)
```

Local development with a local stack instead: `npx supabase start`,
`npx supabase db reset` (applies migrations + `supabase/seed.sql` local
fixtures), then point `.env.local` at the local URL/keys printed by the CLI.
For local type generation after a reset, run the CLI against the local stack
manually; `npm run db:types` intentionally targets the linked remote project
so generated types always match the deployed schema.

Run the app:

```powershell
npm run dev        # http://localhost:3000/ar
```

## Tests

```powershell
npm run lint
npm run typecheck
npm test           # Vitest unit/component tests
npx playwright test --list   # list E2E (most are fixture-gated; see docs/acceptance-report.md)
npx playwright test          # run E2E against env fixtures you provide
```

E2E specs skip cleanly unless their env fixtures are set (see each spec's
header). The load scenario (`e2e/load-session.spec.ts`) is staging-only and
opt-in via `E2E_ALLOW_LOAD=1`.

## Deployment (Vercel + Supabase Cloud)

Approved defaults: Supabase Cloud in an **EU region** and Vercel hosting.
Choose a Vercel function region in the same continent (e.g. `fra1`) to keep
latency to the EU database low.

1. Create the Supabase project, upgrade to a paid plan (daily backups), apply
   migrations, enable anonymous sign-ins, set Site URL / redirect URLs.
2. In Vercel: import this repository, set the three env vars above, deploy.
3. Follow `docs/go-live-checklist.md` end-to-end before classroom use.

Dependency versions in `package.json` are pinned exactly. **Do not upgrade to
a release published within the last 14 days**; check release dates and mutual
compatibility before pinning a new version (see `AGENTS.md`).

## Guides

- Teacher: `docs/teacher-guide.md` · Observer: `docs/observer-guide.md`
- Supervisor: `docs/supervisor-guide.md` · Admin/backups: `docs/admin-backup-guide.md`
- Acceptance mapping: `docs/acceptance-report.md` · Retention: `docs/DATA-RETENTION.md`
