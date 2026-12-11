# Go-live checklist

## Supabase production project

- [ ] Create the production Supabase project (EU region).
- [ ] Upgrade to a paid plan; enable **daily backups** (see `docs/backup-runbook.md`).
- [ ] Apply all migrations: `supabase link --project-ref <ref>` then `supabase db push`.
- [ ] Do **not** run `supabase/seed.sql` on production (local fixtures only).
- [ ] Enable **anonymous sign-ins** (Authentication → Providers/Sign-in) — student join uses them.
- [ ] Set **Site URL** to the production origin and add redirect URLs
      (`<origin>/**` for the deployed domains, plus localhost for development).
- [ ] Verify buckets `activity-files` and `evidence` exist and are **private**.

## Vercel

- [ ] Import the repository; set environment variables (placeholders in `.env.example`):
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Set the production domain; confirm HTTPS is active (custom domain or `*.vercel.app`).
- [ ] Deploy and open the production URL.

## First admin & data

- [ ] Create the first admin account in the Supabase dashboard (Authentication → Users,
      auto-confirm), then set its profile role to `admin` (SQL or dashboard table editor).
- [ ] Sign in as admin; create classes, students (ST codes), and staff assignments.
- [ ] Remove demo/local data: production is fresh — confirm no seed rows
      (`example.test` users, “Local rotation demo” session) exist; delete if a
      local restore was used for bootstrapping.

## Verification (smoke test)

- [ ] Teacher: create a session, activities (upload a PDF), a pre/post test (10 pts).
- [ ] Student (private window): join with code + ST number; answer digital practice (instant feedback); movement prompt shows no inputs.
- [ ] Observer: record observations, an alert, a note, and evidence upload.
- [ ] Supervisor: open dashboard + comparison, download CSV and Excel (codes only),
      approve the finished session; confirm the correction form demands a reason and an audit row appears.
- [ ] Run `supabase/tests/database/at01_rls.sql` against a **staging/local** copy (not production).
- [ ] Confirm response headers include the security headers from `next.config.ts`.
