# WE Focus Stations — Prompts for the AI Code Editor (run in order)

Before Prompt 0: create an empty folder, put `SRS.md` inside `docs/SRS.md`, create a Supabase project (region: Frankfurt / nearest EU), and keep its URL, anon key and service-role key ready.

Rules for using these prompts: paste one prompt at a time. Do not move to the next prompt until the editor finishes, `lint + typecheck + tests` pass, and you have tried the feature in the browser.

---

## PROMPT 0 — Project context (paste first)

```
You are the lead engineer for "WE Focus Stations", a web app for WE Applied Technology School, South Sinai (HP IDEA Phase 2).

Source of truth: docs/SRS.md (Arabic). Read it fully before doing anything.

Create AGENTS.md (and a copy named CLAUDE.md) at the repo root that summarises, in English, the permanent rules below so every later task follows them:

SCOPE
- Implement every requirement FR-01..FR-29 and NFR-01..NFR-05 and satisfy AT-01..AT-07 from docs/SRS.md.
- Do not change educational behaviour, business rules, permissions, KPI formulas or scope.
- Out of scope: native mobile app, AI/camera assessment, automated student monitoring, automatic Kahoot integration, visual-rest station.

STACK (no Nuxt, Vue or Pinia)
- Next.js App Router, React, TypeScript (strict), Tailwind CSS
- Supabase PostgreSQL, Supabase Auth, @supabase/ssr, Realtime, Storage, RLS
- Zustand only for genuinely shared client state
- React Hook Form + Zod, Recharts, next-intl (ar default RTL, en LTR)
- Vitest (unit), Playwright (e2e)
- Pin exact, stable, mutually compatible versions; never install a release published in the last 14 days.

ARCHITECTURE
- Server Components by default; Client Components only for interactivity, Realtime, forms, charts, timer.
- Mutations via Server Actions; exports/imports/PDF via Route Handlers.
- Every Server Action: Zod validation -> server-side role check -> DB write under RLS -> typed {ok, data | error} result.
- Supabase clients: src/lib/supabase/server.ts, browser.ts, middleware.ts, admin.ts (admin.ts imports "server-only"; service-role key never reaches the browser).
- RLS enabled on every table; authorization enforced both server-side and by RLS.
- Route groups under src/app/[locale]/: (public), (staff), (student), (display).
- Feature modules in src/features/<module>/ with components/, actions.ts, queries.ts, schemas.ts, types.ts.
- Shared code only in src/components/ui, src/hooks, src/lib, src/types; translations in src/messages/ar.json and en.json; i18n config in src/i18n/.
- DB changes only via supabase/migrations/*.sql. Generated types in src/types/database.ts.

ROLES: admin, teacher, observer, supervisor, student (as in SRS section 4).

KPI RULES (exact):
- KPI1 completion = completed among present / present x 100
- KPI2 test average = sum of scores / number who took the test (out of 10)
- KPI3 on-task = on-task observations / valid observations x 100
- KPI4 redirections = individual alerts inside fixed window 12:40-13:00; group alerts shown separately; content explanation and general transition signals excluded
- Reduction = (pre - post) / pre x 100 only if pre > 0
- Absence, not taking a test, and "unavailable" observations are never zero; zero denominator shows "Not available"; always show the denominator next to each KPI.

WORKFLOW
- Work only on the task I give you. At the end: run lint, typecheck and tests, list files changed, list which FR/NFR/AT the task covers, then STOP and wait for me.
- Never commit secrets. Keep .env.example updated.

Defaults already approved: Supabase Cloud (EU region), Vercel hosting, student login = temporary session join code + student code, Western digits for codes and scores, Kahoot results entered manually (CSV import later).

Only create AGENTS.md / CLAUDE.md in this step. Do not write app code yet.
```

---

## PROMPT 1 — Foundation and scaffold

```
Task 1: Foundation. Follow AGENTS.md.

1. Scaffold Next.js (App Router, TypeScript strict, Tailwind, ESLint, src/ dir). Pin exact compatible versions of all stack packages; write them to docs/stack-versions.md.
2. Create the full folder structure from AGENTS.md with placeholder index files where useful.
3. next-intl: locales ar (default) and en, locale-prefixed routing (/ar, /en), middleware, locale persisted in a cookie, <html lang dir> set from locale, language switcher component. Tailwind: use logical utilities (ms-, me-, ps-, pe-, start-, end-). Add an Arabic font (IBM Plex Sans Arabic or Cairo via next/font) with Latin pairing.
4. Supabase: server.ts, browser.ts, middleware.ts (session refresh, combined with next-intl middleware), admin.ts (server-only). .env.example with NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
5. Base layouts for (public), (staff), (student), (display) and a simple landing + login page, all translated.
6. UI kit in src/components/ui: Button (large touch targets), Input, Select, Table, Card, Badge, Dialog, Toast for save success/failure (NFR-04), EmptyState showing "Not available".
7. Vitest and Playwright configured with one passing smoke test each (Playwright opens /ar and /en and checks dir=rtl / dir=ltr).
8. Scripts: dev, build, lint, typecheck, test, test:e2e, db:types.

Stop when done.
```

---

## PROMPT 2 — Database schema, RLS and seed

```
Task 2: Database. Follow AGENTS.md and SRS section 13 (entities).

Write SQL migrations in supabase/migrations/ for:
- profiles (id = auth.users.id, role enum admin|teacher|observer|supervisor|student, full_name, locale)
- classes; class_assignments (profile_id, class_id, role); students (class_id, code like ST01 unique per class, display_name)
- sessions (class_id, teacher_id, lesson_title, date, start_time, end_time, measurement_type pre|during|post, mode stations|traditional, status draft|ready|running|finished, approved_at, approved_by)
- session_templates; join_codes (session_id, code, expires_at); session_participants (session_id, student_id, auth_user_id)
- stations (digital|movement|writing); groups; group_members; rotations (session_id, group_id, round 1..3, station) with UNIQUE(session_id, group_id, round) and UNIQUE(session_id, group_id, station)
- session_state (session_id PK, phase, round, phase_started_at, paused_at, paused_ms_total, phase_durations jsonb, updated_by); timer_events (session_id, action, payload, actor, created_at)
- activities (session_id, station, title, instructions, duration_min, external_url, kahoot_url); activity_files (storage path)
- questions (activity_id or assessment_id, type mcq|true_false|open, body, options jsonb, correct_answer, feedback, points)
- assessments (session_id, kind practice|pre|post|individual_task, total_points default 10, is_closed, version)
- attendance (session_id, student_id, status present|absent, recorded_by)
- submissions (assessment_id, student_id, answers jsonb, client_request_id UNIQUE, source online|paper|kahoot_manual|import, submitted_at, status)
- scores (session_id, assessment_id, student_id, score numeric CHECK 0..10, source, graded_by)
- individual_task_completion (session_id, student_id, completed bool, on_time bool)
- observation_slots (session_id, slot_time default 12:44,12:49,12:54,12:59); observations (slot_id, student_id, value on_task|off_task|unavailable, observer_id)
- redirections (session_id, at_time, student_id nullable, is_group bool, station, reason, observer_id, in_window generated from at_time between 12:40 and 13:00, excluded_type null|content_explanation|transition_signal)
- qualitative_notes (session_id, student_id, axis focus|participation|transition|completion, station, observed text, interpretation, author_id)
- evidence (session_id, student_id, file path, kind, no_improvement bool, suggested_changes, author_id)
- targets (kpi, value, is_reference bool, approved_by); approvals; audit_log (table_name, row_id, old jsonb, new jsonb, reason, actor, created_at; append-only)

Rules in the DB:
- Trigger: reject completed=true or a score for a student marked absent in that session (FR-18).
- Trigger: after sessions.approved_at is set, updates to its results require a reason and write old/new to audit_log; no deletes (FR-29, FR-05).
- Helper SQL functions: current_role(), is_assigned_to_class(class_id), current_student_id().
- RLS on every table: admin all; teacher/observer/supervisor only assigned classes; only the session's teacher can update session_state/rotations; observers write observations/redirections/notes/evidence; students read only their session's current activity and their own submissions, never answer keys before is_closed, never other students.
- KPI views: v_kpi_completion, v_kpi_test_average, v_kpi_on_task, v_kpi_redirections, each returning numerator, denominator and value (NULL when denominator = 0).
- Private Storage buckets: activity-files, evidence, with RLS policies.
- Enable Realtime on session_state and rotations.

Seed (supabase/seed.sql): one class "1B" with ST01..ST20, one user per role, one stations session with groups A(7) B(7) C(6) and the Latin-square rotation from SRS section 6.

Generate src/types/database.ts. Add docs/database.md explaining tables and RLS. Write SQL/RLS tests proving a student cannot read another student's rows (AT-01). Stop.
```

---

## PROMPT 3 — Auth, roles and student join

```
Task 3: Authentication and authorization. Follow AGENTS.md.

- Staff login (email/password via Supabase Auth), logout, role-based redirect to the right dashboard.
- Middleware + server guards (src/lib/auth) protecting (staff) by role, (student) for students, (display) for the session teacher.
- Admin area: create/edit staff accounts (Server Action using admin.ts), assign users to classes, manage roles.
- Student join flow (public page): enter session join code + student code -> Server Action validates code not expired and student belongs to the class -> anonymous Supabase sign-in -> insert session_participants -> redirect to student view. Support a shared group device that can switch between group members.
- Teacher can generate/regenerate a join code for a session; code expires when the session finishes.
- All texts translated ar/en, Zod messages translated.
- Playwright: AT-01 — student cannot open admin/teacher routes or another student's data.
Stop.
```

---

## PROMPT 4 — Classes, students, sessions, groups (FR-01 to FR-05)

```
Task 4: Implement FR-01..FR-05.

- FR-01 classes and students CRUD, unique codes (ST01...), CSV import with preview and validation errors per row, manual entry.
- FR-02 session form: lesson title, date, class, teacher, measurement type (pre/during/post), mode (stations/traditional), start/end time (default 12:30-13:15).
- FR-03 groups: manual drag/select or automatic balanced split (20 -> 7/7/6); editable until the session starts; generate Latin-square rotation automatically; actual attendance recorded later.
- FR-04 templates: save session as template, save drafts, copy activities to a new session WITHOUT any student results.
- FR-05 status flow draft -> ready -> running -> finished with clear badges; block unauthorized edits after approval.
- Teacher dashboard: current and upcoming sessions, quick links to students, groups, activities, tests.
- Use URL search params for filters/pagination. React Hook Form + Zod.
- Vitest: balanced grouping and rotation generator (each group visits each station exactly once).
Stop.
```

---

## PROMPT 5 — Live stations, timer, display screen (FR-06 to FR-09)

```
Task 5: Implement FR-06..FR-09 with a server-authoritative timer.

- Default phases from SRS section 6 (10 intro, 7 round, 1 transition, 7, 1, 7, 5 individual task, 5 quiz, 2 wrap-up). Station duration adjustable 5-7 min.
- Teacher control panel: start, pause, resume, end round, confirm transition, change duration. Each action = Server Action that updates session_state and inserts timer_events (actor + time). Only the session teacher may act.
- Remaining time computed on every client from phase_started_at, paused_at, paused_ms_total and a server-clock offset (hook useServerClock). Never a pure client countdown.
- Realtime hook useRealtimeSession subscribing to session_state and rotations; on reload or reconnect state is restored from the DB.
- Classroom display screen (full screen, very large digits readable from the back of the room): round number, remaining time, table of each group's current and next station, transition message, icons + text (not colour only), optional sound toggle.
- Student view shows their group's current station and activity.
- FR-09 traditional (pre-measurement) mode: no stations, same measurement timing, field to log reason for interruption or change.
- Vitest: remaining-time maths incl. pause/resume. Playwright: AT-02 (3 groups, each visits 3 stations once, timer correct after page reload).
Stop.
```

---

## PROMPT 6 — Activities and assessments (FR-10 to FR-17)

```
Task 6: Implement FR-10..FR-17.

- FR-10 activity per station: title, instructions, duration, materials; upload PDF/image to private bucket (validate type and size, signed URLs) or external link.
- FR-11 digital station: MCQ and true/false builder with correct answer and feedback; student answers, saves, auto-graded in practice mode.
- FR-12 Kahoot: store link; teacher enters results manually (source = kahoot_manual). No API integration.
- FR-13 movement station: steps, tools, safety rules; teacher/observer records participation and notes. No student screen required.
- FR-14 writing station: show/print worksheet, optional text answer; teacher reviews open answers and enters score manually.
- FR-15 individual final task separate from group work; teacher marks completed + on time (correctness not required).
- FR-16 equivalent pre and post tests out of 10, point distribution, closed questions auto-graded, open graded manually; answer key hidden until the test is closed.
- FR-17 each attempt linked to student code, session and test with submitted_at, status, score; paper result entry with source; non-participation is NOT zero.
- Idempotent submit: client generates client_request_id; duplicate submit after reconnect returns the existing result (NFR-04).
- Seed example content from SRS (5 particle questions, movement activity, writing table).
- Playwright: AT-03. Vitest: grading logic.
Stop.
```

---

## PROMPT 7 — Measurement and evidence (FR-18 to FR-20, FR-24, FR-25)

```
Task 7: Implement FR-18, FR-19, FR-20, FR-24, FR-25.

- FR-18 quick entry grid per session: attendance, completion, scores; validation blocks score outside 0-10 and completion for absent students; clear save state per row.
- FR-19 observer card: fixed window 12:40-13:00, default slots 12:44/12:49/12:54/12:59, one-tap per student: on-task (1), off-task (0), unavailable; optional fixed observation sample. Works well on a phone/tablet (Zustand buffer for quick taps, saved via Server Action, retry on failure).
- FR-20 alert log: time, student or group alert, station/activity, reason, observer; mark excluded types; individual alerts counted only inside the window, group alerts shown separately.
- FR-24 qualitative notes under 4 axes with date, student code, station, observed quote/behaviour, interpretation.
- FR-25 attach evidence (student work, exit ticket, observation record), owner, no-improvement cases and suggested changes for next cycle.
- Printable paper fallback forms (attendance/observation/alerts) and later entry marked source=paper (NFR-04).
Stop.
```

---

## PROMPT 8 — KPIs, reports, export, approval (FR-21 to FR-23, FR-26 to FR-29)

```
Task 8: Implement FR-21..FR-23 and FR-26..FR-29.

- Pure TypeScript KPI functions in src/features/kpi/ mirroring the SQL views exactly (rules in AGENTS.md).
- FR-21 show present count, test-takers and valid observations next to each KPI; zero denominator -> "Not available".
- FR-22 pre vs post comparison for all present students and a separate paired comparison for students who completed both; percentages as percentage-point differences, scores out of 10, alerts as counts.
- FR-23 reduction % only when pre > 0.
- FR-26 per-session report showing attendance, completion, scores, observations, alerts, with missing data clearly flagged.
- FR-27 supervisor impact dashboard (Recharts): pre/post/target/differences, filters by class, session, period, measurement type (URL search params). Reference values 30% and 5/10 labelled as references, not results.
- FR-28 exports via Route Handlers: detailed CSV and Excel, printable/PDF summary; student codes only, report date and filters used.
- FR-29 supervisor review and approve; after approval edits need a reason and are stored in audit_log without deleting history; show audit history in the report.
- Vitest: AT-04 exact data (16/20=80%, 160/20=8/10, 68/80=85%, 10->6=40%) and AT-05 (absence/unavailable not zero, zero denominator, paired comparison exclusion).
- Playwright: AT-06.
Stop.
```

---

## PROMPT 9 — Hardening, tests and handover

```
Task 9: Hardening and delivery. Follow AGENTS.md.

- Review every Server Action and Route Handler for Zod validation, role check and RLS reliance; review all RLS policies (NFR-02).
- NFR-01: check RTL/LTR on phone, tablet, desktop; large buttons; display screen readable.
- NFR-03: data minimisation, private buckets, retention/deletion setting in admin.
- NFR-04: idempotency, upload validation, clear save feedback everywhere, paper fallback.
- NFR-05: error logging, backup runbook (managed daily backups + pg_dump script), restore test into staging (AT-07), Playwright load scenario: 20 students + teacher + observer + supervisor + display at once.
- Playwright AT-07: network drop and resubmit stores one result.
- Run full test suite; produce docs/acceptance-report.md mapping AT-01..AT-07 to results.
- Docs: README (setup, env, migrations, deploy to Vercel + Supabase), docs/teacher-guide.md and docs/observer-guide.md (short, Arabic), docs/admin-backup-guide.md, test accounts list (no secrets).
Stop.
```
