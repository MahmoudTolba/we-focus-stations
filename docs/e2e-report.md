# E2E execution report — Task H3

## ملخص بالعربية

تم تشغيل الرحلة الكاملة (Playwright) على بيئة اختبار حقيقية (نفس مشروع Supabase الحالي، ببيانات E2E فقط) ببناء إنتاج محلي. **كل خطوات الرحلة الأحد عشر نجحت (14/14 اختباراً) على مشروع `desktop-ar`** بعد إصلاح مجموعة من الأعطاب الحقيقية التي كشفتها الرحلة، أهمها: دالة غير موجودة كانت تمنع حفظ أي إجابات، إنهاء الحصة من مرحلة الاختبار كان يفشل دائماً، اعتماد المشرف كان مستحيلاً بسبب تعارض حارسين، زر الاعتماد لا يرسل القرار، ونموذج تصفية المشرف لا يظهر فعلياً على سطح المكتب. أُوقف السيرفر ونُفّذ التنظيف واكتمل التحقق من صفر مخلفات E2E. لم تُشغَّل مشاريع `desktop-en`/`mobile-*` في هذه الجولة (موثقة أدناه). قائمة الأعطاب المفتوحة في نهاية التقرير.

## Environment

- Date: 2026-12-12. App: production build (`next build` + `next start`, port 3000, `http://127.0.0.1:3000`).
- Browser: system Chrome (`PLAYWRIGHT_CHROMIUM_EXECUTABLE`) — Playwright's bundled Chromium is not installed on this machine.
- Database: the project's existing Supabase project (EU region), used under explicit user authorization. All writes were scoped to E2E fixtures (`E2E-A`/`E2E-B` classes, `e2e-*` accounts, journey sessions, anonymous student joins of E2E students). No real class/student/profile data was modified (verified after cleanup: real classes A1, B1, B2, B4, C1, C2, C3 and pre-existing profiles intact).
- Runner: `npx playwright test e2e/journey/journey.spec.ts --project=desktop-ar` with `E2E_SETUP=0` after manual `npm run e2e:setup` (avoids password rotation desync in global setup). Duration 18.8 min (real-time phases: 600 s setup + 300 s exit waits are inherent to the SRS timer).
- Projects not run: `desktop-en`, `mobile-ar`, `mobile-en` (see Open items). The 390 px overflow checks ran inside step 10 of the desktop-ar run.

## Journey results (desktop-ar) — 14/14 passed

| # | Step | Result | Screenshot |
| --- | --- | --- | --- |
| 1 | Admin creates teacher, assigns E2E-A, greeting + role redirects | Pass | `test-results/journey/ar-01-admin-created-account.png`, `ar-01-new-teacher-greeting.png` |
| 2a | Session + 3 activities + particle questions + pre-test + individual task | Pass | `ar-02-session-created.png`, `ar-02-particle-questions.png`, `ar-02-activities-and-test.png` |
| 2b | Attendance (ST02/ST03 absent), auto-split 7/7/6, ready, start, join code | Pass | `ar-02-session-running.png` |
| 3 | 3 students join per group (ST01/ST08/ST15); wrong code, other-class code, throttling rejected | Pass | `ar-03-student-digital.png`, `ar-03-student-movement.png` |
| 4a | Setup auto-advance, display + student sync, pause/resume, reload restores time | Pass | `ar-04-display-sync.png`, `ar-04-timer-restored.png` |
| 5a | Digital practice instant grading; offline submit → retry stores exactly one attempt | Pass | `ar-05-practice-feedback.png` |
| 4b | End-round rotations (Latin square on student pages), exit phase shows individual task, completion marked | Pass | `ar-04b-exit-completion.png` |
| 5b | Pre-test opens after exit; submit hides answer key until teacher closes; key visible after close + reload | Pass | `ar-05b-test-submitted-no-key.png`, `ar-05b-key-after-close.png` |
| 6 | Observer: observation slots, individual/group/excluded/outside-window alerts (counted = 1), note, PDF evidence, spoofed `.exe` rejected | Pass | `ar-06-observer-records.png` |
| 7 | Quick-entry grid: invalid score rejected, absent student disabled, paper score saved + persisted, finish session | Pass | `ar-07-session-finished.png` |
| 8 | Supervisor: dashboard filters (missing-pair), CSV export (BOM, codes only, formula-neutralised title), session KPI report with denominators, approval, teacher locked after approval, audited correction with reason | Pass | `ar-08-supervisor-dashboard.png`, `ar-08-session-approved.png`, `ar-08-audited-correction.png` |
| 9 | Permissions: student redirected from admin/teacher, teacher2 isolation + not-found, observer unassigned denied | Pass | `ar-09-observer-denied.png` |
| 10 | Theme toggle persists after reload; 390 px no horizontal overflow (teacher home, session detail, student page) | Pass | `ar-10-dark-theme.png` |
| 11 | English pass: teacher session (LTR), supervisor dashboard heading, theme toggle persists | Pass | `en-11-teacher-session.png`, `en-11-supervisor-dashboard.png` |

Failure artifacts from earlier iterations are under `test-results/journey-journey-*/` (screenshots, `error-context.md`, `trace.zip`).

## Real bugs found and fixed

### Application / database (all covered by the green run above)

1. **`set_session_groups` ambiguous column** (`42702`) — migration `20261211210000_fix_set_session_groups.sql`.
2. **Unbound `supabase.rpc` extraction** (`Cannot read properties of undefined (reading 'rest')`) in lessons/timer/reports server actions — fixed with `.bind(supabase)` (`src/features/lessons/actions.ts`, `timer-actions.ts`, `src/features/reports/actions.ts`).
3. **`transitionSessionAction` bypassed the timer RPC guards** (`42501`) — running/finished delegation reworked to call `transition_session_timer` (`src/features/lessons/actions.ts`).
4. **Missing i18n messages** `planning.joinCode`, `learning.save` — added to `ar.json`/`en.json`.
5. **Student submit offline handling** — network errors now toast `errors.save_failed` and retain the same `client_request_id` for retry (`student-learning-content.tsx`); duplicate-safe retry verified in step 5a.
6. **`jsonb_object_length(jsonb)` does not exist** (`42883`) — **every** activity/assessment submission RPC failed at runtime. Replaced in `submit_activity_answers` and `submit_assessment_attempt` — migration `20261211220000_fix_jsonb_object_length.sql`.
7. **Timer auto-advance guard never re-armed** after a clock correction — a failed first `advance_phase` blocked all retries. Guard now resets whenever remaining time is positive again (`session-run-panel.tsx`).
8. **Finishing a session during the assessment phase always failed** (`23514 session_state_assessment_reference_phase_check`) — the `finish` branch did not clear `active_assessment_id`. Migration `20261211230000_fix_timer_finish_assessment_ref.sql`.
9. **Supervisor approval of a finished session was impossible** (`42501`) — the approval trigger stamps `sessions.approved_at`, but `guard_session_update` rejected every update of a finished session. Migration `20261211240000_fix_approval_of_finished_session.sql` (approval-stamp-only updates allowed; all other finished/approved edits remain blocked).
10. **Approve/Reject buttons sent an empty decision** — `new FormData(form)` excludes the clicked submit button, so `fields.get('decision')` was always `''` and the action returned `invalid_input`. The decision is now read from the submitter (`approval-panel.tsx`). (The shared `Button` component forwards `name`/`value` correctly.)
11. **Supervisor filter form never painted on desktop** — children of a closed `<details>` are not rendered/hit-testable in Chrome despite the CSS `display:block` override (`lg:open` set no attribute). The drawer is now rendered `open` (`supervisor/page.tsx`); on mobile it remains collapsible via the summary.
12. **Native validation silently blocked intended error paths** — `noValidate` added to the quick-entry grid form (score `max=10` prevented the `invalid_score` inline error from ever showing) and the score-correction form (`minLength=3` prevented the client-validation toast). Both handlers already validate and surface errors.

### Test harness / fixtures

- `scripts/e2e-cleanup.mjs`: unlink anonymous student profiles (and their auth users) before deleting E2E students — leftover `profiles_student_id_key` links previously blocked student deletion and re-join.
- Guard migrations so service-role cleanup can delete E2E rows without weakening authenticated-user rules: `20261211250000_service_role_cleanup_guards.sql` (planning/timer guards: service-role DELETE only), `20261211260000_audit_log_service_role_cleanup.sql` (service-role may null `audit_log.session_id` on session delete and delete audit rows during cleanup; append-only remains enforced for all other roles). The cleanup script also still ignores per-table delete errors — see Open items.
- `scripts/e2e-setup.mjs`: supervisor is now assigned to E2E-B as well (journey step 8 filters by it).
- `playwright.config.ts`: `expect` timeout 15 s → 30 s (cold production actions).
- Journey spec locator/assertion fixes: completion form scoped by save button; exact-match labels where one label contains another («منشغل»/«غير منشغل», notes «التفسير»); per-context `x-real-ip` join headers; throttle loop waits for the actual rate-limit response; transient-toast expectations replaced/wrapped with persistence-after-reload assertions; supervisor KPI assertions moved to the per-session report (dashboard KPI cards require both pre+post sessions — the journey creates a pre session only); English step falls back to opening the newest journey session if a worker restart loses in-memory state.

Migrations pushed by the user during H3: `20261211210000`, `20261211220000`, `20261211230000`, `20261211240000`, `20261211250000`, `20261211260000`.

## Task K live verification (2026-12-12)

`e2e/join-security.spec.ts` run against the same project after `e2e:setup` (allowed URL confirmed to match `nxtcdidzynxkjeivwfuf`), production build + `next start`, system Chrome, `desktop-ar`: **4/4 passed in 2.5 min** — see Open items 1–2. One test-locator fix was needed (strict-mode clash with the route announcer; assertions now use message text). Cleanup ran afterwards and a read-only recount confirmed zero E2E leftovers (classes, sessions, `e2e-*` users/profiles, E2E audit rows); 3 superseded anonymous identities from the rejoin tests were deleted explicitly. Real classes A1–C3 intact.

## Cleanup verification

Final `npm run e2e:cleanup` followed by read-only counts (service role):

- E2E classes (`E2E-%`): **0** (real classes A1, B1, B2, B4, C1, C2, C3 intact).
- Journey sessions (`%E2E Journey%`): **0**.
- `e2e-*` auth users / profiles: **0 / 0**; profiles linked to students: only the pre-existing seed link.
- Audit rows mentioning E2E: **0** (cleanup deletes them via the service-role allowance above).
- 6 orphan anonymous auth identities created by 2026-12-11 diagnostic scripts (no profile link to any student row) were deleted explicitly; all other pre-existing accounts untouched.
- Production server on port 3000 stopped after the run.

## Open bugs (not fixed — product decisions or follow-up)

1. ~~**High — student re-join from a new browser fails.**~~ **Fixed in Task K (migration `20261211270000`), verified live 2026-12-12.** `join_session` now atomically unlinks the previous anonymous identity and links the new one in the same transaction (newest connection wins), records `join`/`rejoin`/`reset` events in the new `student_join_events` log, and the superseded device shows a calm localized message. The teacher session page gained a Student connections panel (last join, rejoin count, Reset connection). Live evidence: `e2e/join-security.spec.ts` on `desktop-ar` — 4/4 passed (2.5 min): fresh-context rejoin landed on the same station and the old device showed `deviceReplaced`; teacher reset allowed a clean rejoin.
2. ~~**High — per-IP join throttle vs classroom NAT.**~~ **Fixed in Task K (migration `20261211270000`), verified live 2026-12-12.** Only failed attempts are counted, in three buckets (IP 60/15 min, student code in session 8/15 min, join code 100/15 min; constants in `src/features/auth/join-policy.ts`); successful joins never increment and clear the per-student counter. Distinct localized messages for wrong code vs rate-limited (with retry-after minutes) vs session-not-running. Teachers can view recent failures per student and clear a lock from the connections panel. Live evidence: `e2e/join-security.spec.ts` — 9 wrong attempts for ST99 throttled at the student-code limit while ST01 joined unaffected; all 20 students joined from the same IP without blocking. Vitest `join-policy.test.ts` also passing (132/132 unit tests).
3. **Medium — journey matrix incomplete.** `desktop-en`, `mobile-ar`, `mobile-en` were not run (each full run takes ~19 min due to real-time timer phases, and repeated runs collide with the throttle in item 2). Step 10 covers 390 px overflow inside the desktop run, but mobile-specific locator/layout risks remain unverified. Run on staging per `docs/e2e-guide.md`.
4. **Low — cleanup script ignores delete errors.** `scripts/e2e-cleanup.mjs` does not surface per-table delete failures (this masked leftover sessions for several runs). Recommend logging failures and asserting zero leftovers. Related: the service role lacks grants on some tables (e.g. reading `activity_submissions` returns `42501`), so some child deletes can fail silently; session deletion cascades cover most cases.
5. **Low — timer auto-advance depends on an open run page.** `advance_phase` is triggered by the teacher run panel (and validated by the RPC whenever a client next syncs). Verify manually that phases still advance correctly if the teacher's tab is closed at expiry.
6. **Note — `src/types/database.ts` encoding.** The user-regenerated file was UTF-16LE, which broke ESLint parsing. It was converted to UTF-8 with content unchanged (no regeneration by the agent). Please keep UTF-8 on future regenerations.

## Cannot be verified automatically (manual checklist)

- Backup restore drill into a test environment (`docs/backup-runbook.md`) — still required.
- AT-01 SQL suite (`supabase/tests/database/at01_rls.sql`) against staging.
- Load scenario (`e2e/load-session.spec.ts`, 20 students + staff + display concurrently) on staging only.
- Real classroom conditions: display readability from the back of the room, transition sound/visual cues, shared-NAT joins (see Open item 2), tablet/phone touch targets.
- Paper fallback end-to-end with printed forms (step 7 covers the digital side only).
- Retention/privacy sign-off in `docs/go-live-checklist.md` / `docs/DATA-RETENTION.md`.

## Quality gates after the green run

- `npm run lint` — pass (after the UTF-8 conversion in Open item 6).
- `npm run typecheck` — pass.
- `npm test` — 118/118 unit tests pass (25 files).
- Production build — pass (built before the final run; the only post-build changes were the audit-guard migration, test/script files, and this report).

## Files changed in H3 (this session's segment)

- Migrations: `supabase/migrations/20261211240000_fix_approval_of_finished_session.sql`, `20261211250000_service_role_cleanup_guards.sql`, `20261211260000_audit_log_service_role_cleanup.sql` (plus earlier H3 migrations listed above).
- App: `src/features/lessons/components/session-run-panel.tsx` (auto-advance re-arm), `src/features/lessons/components/quick-entry-grid.tsx` (`noValidate`), `src/features/reports/components/approval-panel.tsx` (`noValidate` + submitter decision), `src/app/[locale]/(staff)/supervisor/page.tsx` (filter drawer `open`).
- Harness: `scripts/e2e-cleanup.mjs`, `scripts/e2e-setup.mjs`, `playwright.config.ts`, `e2e/journey/journey.spec.ts`.
- Docs: `docs/e2e-report.md` (this file), `docs/acceptance-report.md` (H3 evidence), `src/types/database.ts` (encoding only).
