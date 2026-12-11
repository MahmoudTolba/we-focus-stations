# Acceptance report (AT-01 … AT-07)

Status key: **Automated** = runs in CI/unit tests without live fixtures ·
**Fixture-gated** = Playwright/SQL spec written, skips until env fixtures
exist · **Manual** = must be executed by a human.

| Case | Requirement | Evidence | Status |
| --- | --- | --- | --- |
| AT-01 Permissions | Student cannot open admin or a classmate's data | `e2e/auth-at01.spec.ts` (join + staff-page redirect + REST self-read check); `supabase/tests/database/at01_rls.sql` (classmate/other-class reads, key masking, storage objects, KPI views, direct-insert denial); unit `authorization.test.ts` | Fixture-gated (run E2E with student/teacher fixtures; run SQL file on local/staging DB) |
| AT-02 Station operation | 20 students / 3 groups rotate through all stations once; timer survives refresh | `e2e/fr-06-08-timer.spec.ts`; timer unit tests (`timer.test.ts`, `planning.test.ts`) | Fixture-gated E2E + automated unit |
| AT-03 Activities | Closed answers graded by key; paper result saved manually | `e2e/at03-activities.spec.ts`; Vitest grading (`assessments/grading.test.ts`, `activities/schemas.test.ts`, seed data) | Fixture-gated E2E + automated unit |
| AT-04 KPI calculation | 16/20 = 80%; 160/20 = 8/10; 68/80 = 85%; alerts 10 → 6 = −40% | `src/features/kpi/kpi.test.ts` (exact AT-04 fixtures, cross-checked against the SQL view definitions) | Automated |
| AT-05 Incomplete data | Absence/unavailable ≠ zero; zero denominator → “Not available”; paired comparison excludes partial students | `kpi.test.ts` AT-05 block; `redirections/classification.test.ts`; `observations/buffer.test.ts` | Automated |
| AT-06 Reports & documentation | Report matches source records; exports by student code; notes + audit trail visible | `e2e/at06-reports.spec.ts`; export/filter/approval unit tests (`features/reports/*.test.ts`); session report + audit history UI | Fixture-gated E2E + automated unit |
| AT-07 Connectivity & backup | Reconnect does not duplicate a result; backup restores in a test environment | `e2e/at07-reconnect.spec.ts` (drop-then-retry, single stored attempt); idempotency unit tests (grading, quick-entry deterministic keys, buffer retry); restore procedure in `docs/backup-runbook.md` | Fixture-gated E2E; **restore test is Manual** |

## Still to run by a human

1. AT-01 SQL file against a local/staging database (see its header).
2. All fixture-gated Playwright specs against staging with real accounts
   (AT-01, AT-02, AT-03, AT-06, AT-07) — instructions in each spec header.
3. Backup restore drill into staging (runbook §Restore test) and record the result.
4. Load scenario on staging only: `e2e/load-session.spec.ts` with
   `E2E_ALLOW_LOAD=1` and the `E2E_LOAD_*` fixtures (20 students + staff + display).
5. Visual pass: Arabic RTL on phone/tablet/desktop, display-screen readability
   from the back of the classroom, keyboard-only completion of one full flow.
6. Confirm production go-live items in `docs/go-live-checklist.md`,
   including retention periods approval (`docs/DATA-RETENTION.md`).
