# Student data retention and deletion policy (NFR-03)

Status: **draft for school approval** — periods below must be confirmed by the
school/team before production use. Owner: system administrator.

## What we store

- Students: code (e.g. ST01) and display name only. No national IDs, no photos
  or recordings are collected by the application.
- Session data: attendance, task completion, scores, observations,
  redirections, qualitative notes, and evidence files (student work, exit
  tickets, observation records) in the private `evidence` bucket.
- Exports contain student codes only (never display names).

## Retention

| Data | Retention |
| --- | --- |
| Session/measurement records (attendance, scores, observations, alerts, notes) | Keep for the academic year of collection plus the school-approved archive period; then delete or anonymise. |
| Evidence files (private bucket) | Same period as their session. Signed URLs expire after 10 minutes and are never stored. |
| Backups (Supabase/Vercel platform) | Per platform backup settings; deleted data ages out of backups within the backup window. Verify restorability in a test environment before relying on backups (NFR-05). |

## Deletion procedure (verified student/parent request or end of retention)

1. Admin exports a final code-only copy if the school requires an archive.
2. Delete the student's evidence objects, then rows in dependency order:
   evidence, qualitative_notes, redirections, observations, scores,
   submissions, activity_submissions, individual_task_completion, attendance,
   group_members/participants, session_participants — or delete the student
   row and let cascading foreign keys remove session data (check FK behaviour
   in a staging copy first; several links are `restrict` by design).
3. Remove the linked auth/profile records.
4. Confirm with a code-only export/query that no rows remain for the student.

Hard deletes in the admin UI are restricted (`restrict` foreign keys), so
accidental one-click erasure of a class with students is prevented by the
database. Any manual SQL deletion must run as a reviewed, backed-up change —
never from application code with the service-role key.

## Access

- Attachments live only in private buckets and are served via short-lived
  signed URLs after server-side authorisation (RLS + assigned-class checks).
- Students can never read evidence, other students' data, or answer keys
  before a test is closed (covered by `supabase/tests/database/at01_rls.sql`).
- No student images or recordings are published. Consent rules for any future
  media uploads must be added here before enabling them.
