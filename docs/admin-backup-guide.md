# Admin & backup guide

## Accounts and classes

1. Sign in as admin → create staff accounts (teacher / observer / supervisor)
   with the **Create staff** form. The temporary password is set by the admin
   in that moment and handed to the person directly — never write passwords
   in documents, tickets, or chat logs.
2. Create classes and students (codes such as ST01…ST20); CSV import is
   available on the students page. Assign staff to classes (teacher/observer/
   supervisor) — assignment drives all row-level access.
3. Student access needs no accounts: students join a ready/running session
   with the temporary join code + their student code (anonymous sign-in must
   be enabled on the Supabase project).

## Backups (summary — details in `docs/backup-runbook.md`)

- Production runs on a paid Supabase plan with **daily managed backups**
  enabled. Verify the backup window/status in the dashboard monthly.
- Manual snapshots: `node scripts/backup.mjs` with `BACKUP_DATABASE_URL` set
  in your shell only (sample in the runbook). Dumps land in `./backups`
  (git-ignored). Suggested retention: daily 7d, weekly 4w, monthly 3m.
- Test a restore into staging quarterly and record the result; a backup that
  was never restored is assumed broken.

## Retention & deletion

Follow `docs/DATA-RETENTION.md` (draft pending school approval): keep session
data for the academic year plus the approved archive period, delete/anonymise
afterwards via the documented procedure, and remember deleted data ages out
of platform backups within the backup window.

## Platform checklist pointers

Production setup order (project → paid plan → migrations → anon sign-ins →
auth URLs → Vercel env vars → first admin → smoke test) is in
`docs/go-live-checklist.md`. Type generation: `npm run db:types` (linked
remote project, UTF-8 without BOM).
