# WE Focus Stations — Permanent Project Rules

These rules apply to every task in this repository. `docs/SRS.md` (Arabic, version 1.0) is the product source of truth. Read the relevant SRS sections before implementation; when behavior is unclear, preserve the SRS and ask rather than inventing or changing educational behavior. This project is for WE Applied Technology School, South Sinai, HP IDEA Phase 2.

## Scope and traceability

- Implement every functional requirement FR-01 through FR-29, every non-functional requirement NFR-01 through NFR-05, and satisfy acceptance tests AT-01 through AT-07 in `docs/SRS.md`.
- Work only on the task requested. Do not change educational behavior, business rules, permissions, KPI formulas, or agreed scope.
- Out of scope: a native mobile app; AI- or camera-based movement assessment; automated student monitoring; automatic Kahoot integration; and a visual-rest station.
- The initial cohort is one class of 20 students, with three groups and three stations (digital, movement, written). Keep the system extensible to additional classes as required by FR-01.
- Preserve the SRS distinction between the site supporting classroom activities and the activities themselves. Students must not use screens during movement activities; support shared group devices and manual individual entry for paper activities.
- Keep SRS acceptance criteria traceable in implementation and documentation. AT-04 values are test fixtures, not actual school results. Baseline/target figures in the SRS are references until verified and approved; never substitute them for measured results.

## Approved stack and versions

- Next.js App Router, React, strict TypeScript, and Tailwind CSS. Do not use Nuxt, Vue, or Pinia.
- Supabase PostgreSQL, Supabase Auth, `@supabase/ssr`, Realtime, Storage, and Row Level Security (RLS).
- Zustand only for genuinely shared client state. Use React Hook Form with Zod, Recharts, and next-intl. Arabic is the default locale and uses RTL; English uses LTR.
- Vitest for unit tests and Playwright for end-to-end tests.
- Pin exact, stable, mutually compatible dependency versions. Never install a release published within the last 14 days. Check release dates before adding or upgrading dependencies.
- Approved deployment defaults: Supabase Cloud in the EU region and Vercel hosting.

## Architecture and security

- Prefer Server Components. Use Client Components only where interactivity, Realtime, forms, charts, or the timer require them.
- Perform mutations with Server Actions. Use Route Handlers for exports, imports, and PDF generation.
- Every Server Action must follow this order: Zod input validation, server-side role/authorization check, database write under RLS, then a typed `{ ok, data } | { ok, error }` result. Do not trust client-supplied roles or identifiers for authorization.
- Keep Supabase clients in `src/lib/supabase/server.ts`, `src/lib/supabase/browser.ts`, `src/lib/supabase/middleware.ts`, and `src/lib/supabase/admin.ts`. The admin client must import `server-only`; a service-role key must never reach browser code.
- Enable RLS on every table. Enforce authorization both on the server and through RLS. The teacher alone controls a running lesson; students cannot access administration screens or classmates’ data; observers see only assigned classes; supervisors review/approve and export according to the SRS role model.
- Separate public display functionality from protected administration. Organize route groups under `src/app/[locale]/`: `(public)`, `(staff)`, `(student)`, and `(display)`.
- Use feature modules under `src/features/<module>/`, with `components/`, `actions.ts`, `queries.ts`, `schemas.ts`, and `types.ts` as appropriate. Shared code belongs only in `src/components/ui`, `src/hooks`, `src/lib`, or `src/types`.
- Put translations in `src/messages/ar.json` and `src/messages/en.json`; i18n configuration belongs in `src/i18n/`.
- Make database changes only through `supabase/migrations/*.sql`. Keep generated database types in `src/types/database.ts` up to date.
- Validate inputs and uploaded files; protect student data and attachments; minimize personal data; use HTTPS; communicate save success/failure; and prevent duplicate submissions after reconnects. Support the SRS paper fallback when the network is unavailable.
- Never commit secrets. Keep `.env.example` current with variable names and safe placeholders only; never put credentials or real keys in it.

## Roles

Use exactly the SRS roles: `admin`, `teacher`, `observer`, `supervisor`, and `student`. Their permissions must match section 4 of `docs/SRS.md`; do not broaden access for convenience.

## Educational workflow invariants

- A lesson has draft, ready, in-progress, and completed states. Protect approved results from unauthorized edits; retain an audit trail with reason for post-approval changes.
- Preserve the SRS’s station rotation: three groups visit all three stations exactly once, with no repeated or skipped station. The teacher is the sole controller. The central timer supports start, pause, resume, end, confirmed transition, adjustable duration, and records time changes. Restore the correct round and time after refresh or reconnection.
- Show group, current/next station, remaining time, and clear visual transition cues; optional sound must not be the sole cue and color must not be the only signal. Support the pre-measurement lesson without station rotations.
- Keep digital training answers automatically graded as specified; open-ended and written answers are teacher-reviewed/manual. Do not reveal an assessment answer key before the test closes. A missing test attempt is not an automatic zero. Completion of the individual exit activity is based on required parts and timely submission, not answer correctness.
- Attendance, completion, scores, observations, redirections, evidence, and measurement approval must follow the SRS definitions. Do not infer values for absent students or unavailable observations.
- Student join defaults: temporary session join code plus student code. Use Western digits for codes and scores. Kahoot results are entered manually; CSV import may be added later when its format is agreed. Do not assume a Kahoot API or automatic integration.

## KPI rules — exact

- KPI 1, completion: completed among present ÷ present × 100.
- KPI 2, test average: sum of scores ÷ number who took the test, reported out of 10.
- KPI 3, on-task: on-task observations ÷ valid observations × 100.
- KPI 4, redirections: count individual alerts inside the fixed 12:42–13:02 window. Show group alerts separately. Exclude content explanations and general transition signals.
- Redirection reduction: `(pre - post) / pre × 100`, only when `pre > 0`.
- Absence, not taking a test, and “unavailable” observations are never zero. A zero denominator displays “Not available”. Always show the denominator alongside each KPI. Exclude invalid/unavailable observations and absences from the appropriate denominators. Shared pre/post comparisons include only students who completed both measurements.
- Report percentage differences in percentage points, test scores out of 10, and alerts as counts. Do not conflate percentage-point differences with percent reduction.

## Quality and handoff workflow

- Arabic RTL is the default; English is LTR. Keep interfaces clear on desktop, tablet, and phone, with large controls and a timer readable from the back of a classroom. Do not rely on color alone.
- Protect student privacy, apply attachment access and retention rules, and do not publish student images or recordings without required consent.
- Support the SRS’s initial concurrency target of 20 students plus teacher, observer, supervisor, and display screen; backups must be restorable and tested in a test environment.
- Work only on the task requested. At the end of each implementation task, run lint, typecheck, and tests; report the files changed and the FR/NFR/AT items covered; then stop and wait. If a check cannot run, state why and what remains unverified.
- In a documentation-only task, do not create or modify application code. Report only the checks appropriate to the requested artifact and do not imply that app-level checks were run.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
