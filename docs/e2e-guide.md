# End-to-end test guide (Task H1)

Browser journeys run against a **separate staging Supabase project** — never
production, and never with real student data. All fixtures are synthetic
(`E2E-A`/`E2E-B` classes, ST codes, `@e2e.test` accounts).

## One-time staging setup

1. Create a staging Supabase project (EU region), apply migrations
   (`supabase link --project-ref <staging-ref> && supabase db push`), and
   enable anonymous sign-ins.
2. Copy `.env.example` to `.env.local` pointing at the **staging** project
   (`NEXT_PUBLIC_SUPABASE_URL`, anon key, service-role key). `.env.local` is
   gitignored — never commit it, and the setup script only reads it locally.
3. Deploy or run the app against staging (local `npm run dev` against the
   staging URL is fine).

## Provision fixtures

```powershell
npm run e2e:setup    # node scripts/e2e-setup.mjs
```

Creates/reuses `e2e-admin`, `e2e-teacher`, `e2e-teacher2` (class E2E-B only),
`e2e-observer`, `e2e-supervisor` with freshly generated strong passwords,
classes **E2E-A** (ST01–ST20) and **E2E-B** (ST01–ST05), and staff
assignments. Credentials are written **only** to `.env.e2e` (gitignored);
the script prints just the file path. Playwright runs this automatically via
`e2e/global-setup.ts` when `.env.local` has a service-role key (set
`E2E_SETUP=0` to skip).

## Run tests

```powershell
npm run e2e:journey   # AT-03 + AT-06 + AT-07 journey specs (workers=1, 4 projects: desktop/mobile × ar/en)
npm run test:e2e      # all specs (most skip cleanly without fixtures)
npm run e2e:report    # open the last HTML report (trace/video/screenshots kept on failure in test-results/)
```

Projects: `desktop-ar`, `desktop-en` (1280px) and `mobile-ar`, `mobile-en`
(390px). Traces, screenshots, and videos are retained on failure under
`test-results/` (gitignored).

## Cleanup

```powershell
npm run e2e:cleanup   # node scripts/e2e-cleanup.mjs
```

Deletes E2E-A/E2E-B sessions and rows in dependency-safe order, storage
objects in both private buckets, the classes/students/assignments, and all
`e2e-*` auth users. Safety guard: it refuses to run unless the configured
Supabase URL exactly matches `E2E_ALLOWED_SUPABASE_URL` in `.env.e2e`
(written by setup), protecting production by mistake. Append-only
`audit_log` rows survive by design (session link is nulled by FK).

## Rules

- Staging only; synthetic data only; never real student names/photos.
- Passwords live exclusively in `.env.e2e` / CI secret stores — never commit,
  print, or paste them into docs or tickets.
- The load scenario (`e2e/load-session.spec.ts`, 20 students + staff +
  display) additionally requires `E2E_ALLOW_LOAD=1` — see its header.
