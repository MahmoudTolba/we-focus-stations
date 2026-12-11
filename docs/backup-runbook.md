# Backup runbook (NFR-05)

## Strategy

1. **Managed daily backups (primary).** The production Supabase project must be
   on a paid plan with **daily backups** enabled (and point-in-time recovery
   where available). Managed backups are the recovery source of truth.
2. **Manual `pg_dump` snapshots (secondary).** Run
   `node scripts/backup.mjs` on a schedule (e.g. weekly cron on an operations
   machine) in addition to managed backups. The script reads the connection
   string from `BACKUP_DATABASE_URL` — never hard-code it, never commit it,
   never log it. Output goes to `BACKUP_DIR` (default `./backups`, git-ignored).

```powershell
$env:BACKUP_DATABASE_URL = "postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?sslmode=require"
node scripts/backup.mjs
# Remove the variable afterwards: Remove-Item Env:BACKUP_DATABASE_URL
```

Retention suggestion: keep daily dumps 7 days, weekly dumps 4 weeks, monthly
dumps 3 months, then delete. Managed Supabase backups follow the plan's
retention; confirm the window in the dashboard.

## Restore test procedure (staging, quarterly)

1. Create a throwaway staging Supabase project (or `supabase start` locally).
2. Restore the dump into the empty staging database:

   ```bash
   pg_restore --no-owner --dbname="$STAGING_DATABASE_URL" backups/we-focus-<stamp>.dump
   ```

   Alternative for a migrations-only rebuild: link staging, run
   `supabase db push`, then restore `--data-only` if you must avoid schema drift.
3. Point a staging deployment's env vars at the staging project
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and smoke-test:
   teacher login, join a session as a student, open the display screen.
4. Run the AT-01 SQL checks: `psql "$STAGING_DATABASE_URL" -f supabase/tests/database/at01_rls.sql`
   (it is transactional and rolls back).
5. Record date, dump file, result, and tester in the ops log; delete the dump
   copy from the test machine according to the retention table above.

## Error logging

Route Handlers log failures via `logError` (`src/lib/logging.ts`): only a
context label, error name/code, and a sanitised truncated message (emails and
token-like patterns redacted). Server Actions return typed error codes to the
client and never log inputs. **Never** add passwords, answer keys, tokens, or
student personal data to logs. Review logs weekly for `export_failed` /
`student-session-content` entries.
