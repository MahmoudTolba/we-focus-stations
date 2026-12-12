# Database foundation

The PostgreSQL schema is installed only through `supabase/migrations/*.sql`. The initial migration defines the role and workflow enums, tables, integrity triggers, KPI views, explicit API grants, RLS policies, private Storage buckets, and Realtime publication entries. `supabase/seed.sql` is a local-only fixture and contains no usable credentials.

## Data model

- Identity and class: `profiles` references `auth.users`; `classes`, `class_assignments`, and `students` establish classes, staff assignments, and per-class student codes.
- Lesson: `sessions`, `session_templates`, `join_codes`, and `session_participants` describe a lesson and its roster. Groups, group membership, station catalog, rotations, `session_state`, and `timer_events` support classroom execution.
- Content and results: `activities`, `activity_files`, `assessments`, and `questions` hold activity/test content. `attendance`, `submissions`, `scores`, and `individual_task_completion` hold student results. Client submission UUIDs are unique for reconnect idempotency.
- Observation and review: `observation_slots`, `observations`, `redirections`, `qualitative_notes`, `evidence`, `targets`, `approvals`, and append-only `audit_log` support measurements, review, and evidence.

Foreign keys bind students, groups, activities, assessments, and results to their session/class. The database rejects results for absent students, prevents setting a student absent after recording results, constrains score range and station rotations, and protects approved sessions. Changes to result rows after approval require a transaction-local `app.audit_reason` setting (or `x-audit-reason` request header) and create an audit row; deletes are rejected. Audit records cannot be updated or deleted.

## Authorization and privacy

RLS is enabled on every public application table. SQL grants are explicit because Supabase API auto-grants are disabled. `current_role()`, `current_student_id()`, `is_assigned_to_class()`, and session-scoped helper functions derive access from the authenticated identity. Administrators manage the system; assigned staff see their classes; only the lesson teacher controls timer state and rotations; observers record observations and evidence. Students have self-only access to student-linked data and only see permitted current lesson content. Question keys are served through a narrowly scoped function only after an assessment closes. Storage buckets `activity-files` and `evidence` are private, and their object policies require matching metadata rows.

Profile role changes are guarded separately from the `SECURITY DEFINER` execution identity: authenticated JWTs may change roles only when the caller's existing app profile is admin; `service_role` JWTs and trusted direct database sessions with no `auth.uid()` are also allowed for backend administration and seed execution. Client grants still exclude direct updates to `student_id`.

## KPI views

`v_kpi_completion`, `v_kpi_test_average`, `v_kpi_on_task`, and `v_kpi_redirections` expose numerator, denominator, and value. The first three produce `NULL` for a zero denominator; unavailable observations and missing test attempts do not enter denominators. Completion uses present students; test average counts submitted scores; redirections count only individual, in-window, non-excluded alerts. KPI views use `security_invoker = true` so caller RLS remains in force. The redirection window is `112:40, 13:00)`.

## Local workflow

1. Install Docker Desktop and run `npx supabase start`.
2. Apply schema and fixtures with `npx supabase db reset` (the local-only default).
3. Run SQL tests with `npx supabase test db`.
4. Regenerate types using `npm run db:types`; this script uses `supabase gen types --local` and never targets a remote database.

The fixture uses class 1B, ST01–ST20, groups A/B/C sized 7/7/6, and a Latin-square rotation (A: digital/movement/writing; B: movement/writing/digital; C: writing/digital/movement). Fixture identities use `example.test` addresses and no passwords; create local auth credentials separately when interactive sign-in is needed.

## Limits

PostgreSQL time-only redirection values are interpreted as school local time. Application actions must set `app.change_reason` only after validation and authorization; the audit trigger requires a nonblank value for post-approval result changes. Keep this schema aligned with the SRS whenever session workflow rules evolve.
