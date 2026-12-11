<div dir="rtl">

## ملخص تنفيذي (بالعربية)

راجعنا المشروع كاملاً كمراجع منتج وضمان جودة دون تغيير أي كود مصدري. النتيجة العامة: التطبيق مكتمل وظيفياً بدرجة عالية، وكل فحوص الجودة الآلية خضراء (الفحص النوعي والاختبارات الوحدوية 101 اختباراً وبناء الإنتاج). البنية التحتية سليمة: كل الإجراءات الخادمية تتحقق من المدخلات والصلاحيات، وسياسات الصفوف (RLS) صارمة، ومفاتيح الإجابة لا تصل إلى الطالب قبل إغلاق الاختبار.

أهم الملاحظات: (1) التنقّل هو أضعف نقطة — شريط العنوان في التخطيطات ليس رابطاً ولا توجد روابط لأقسام كل دور، فيضطر المستخدم للرجوع بالزر الخلفي أو كتابة العنوان يدوياً؛ صفحات تعديل الحصة وبعض الصفحات الفرعية بلا رابط عودة. (2) لا توجد ملفات `loading.tsx` أو `error.tsx`، فكل تنقّل ينتظر اكتمال جميع الاستعلامات. (3) جلب المستخدم الحالي يتم مرتين في الطلب الواحد (التخطيط + الصفحة). (4) تحميل خطّي العربية واللاتينية معاً في كل صفحة. (5) لا توجد فهارس لقواعد البيانات على بعض جداول السجلات الميدانية. (6) اختبارات القبول الحية (AT-01 إلى AT-07) مكتوبة لكنها لم تُشغَّل بعد على بيانات حقيقية، وتجربة استعادة النسخة الاحتياطي وحمل 20 طالباً ما زالتا يدويتين.

التوصيات الأولى سهلة نسبياً: روابط تنقّل واضحة في التخطيطات، حالات تحميل عند التنقل، تخزين مؤقت للمستخدم الحالي، فهارس إضافية، وتشغيل اختبارات القبول على بيئة اختبار قبل الإطلاق.

</div>

# WE Focus Stations — Product & QA Review

Read-only review against `AGENTS.md` and `docs/SRS.md` (v1.0). No source code was changed for this report.

## 1. Automated checks (this review)

| Check | Result |
| --- | --- |
| `npm run lint` | ✅ Pass, 0 errors, 0 warnings |
| `npm run typecheck` | ✅ Pass (`tsc --noEmit`, strict) |
| `npm test` | ✅ **101 tests passed**, 21 files (~44 s) |
| `npm run build` | ✅ Pass — 36 routes generated, no warnings surfaced |

No secrets were printed or requested during this review.

## 2. Routes, roles, and navigation

### 2.1 Route inventory

| Route | Role(s) | How reached |
| --- | --- | --- |
| `/` (landing) | Public | Root URL |
| `/login` | Public (staff only outcome) | Landing CTA; students are redirected away |
| `/join` | Public → student session | Landing CTA; login page link; student “no session” card |
| `/student` | Student | Post-join redirect; role home redirect |
| `/display` | Teacher | Typed URL only — placeholder dead end (see §2.2) |
| `/display/[sessionId]` | Teacher | Teacher run page “open display”; typed URL |
| `/admin`, `/admin/classes`, `/admin/students` | Admin | Login redirect; admin page links (classes/students; sessions link points into teacher area, allowed for admin) |
| `/change-password` | All staff roles | Header link — **also shown to students**, who are bounced back (see §2.2) |
| `/teacher` | Teacher | Login redirect |
| `/teacher/classes` | Teacher | Teacher home buttons/cards |
| `/teacher/sessions`, `/teacher/sessions/new` | Teacher (+admin on list) | Teacher home |
| `/teacher/sessions/[id]` | Teacher (own) / admin | Home/session lists; anchor nav (groups, activities, tests, students, alerts, notes, evidence) |
| `/teacher/sessions/[id]/edit` | Teacher (own) / admin | Session page header link (hidden when locked) |
| `/teacher/sessions/[id]/run` | Teacher (own) | Session workflow actions |
| `/teacher/sessions/[id]/report` | Teacher (own) / admin | Session page header link |
| `/teacher/sessions/[id]/paper-forms` | Teacher / observer / admin | Session page students-section link |
| `/observer`, `/observer/sessions/[id]` | Observer | Login redirect; observer home list |
| `/supervisor` | Supervisor | Login redirect |
| `/supervisor/reports/[id]` | Supervisor (assigned) | Supervisor session list |
| `/supervisor/summary` | Supervisor (assigned) / admin | Dashboard export buttons |
| `/staff` | Any staff (layout) | Typed URL only — placeholder dead end |
| `GET /api/exports` | Supervisor/teacher/admin (assigned) | Dashboard download links |
| `GET /api/student/session-content` | Student | Student live-session fetch |
| `GET /api/time` | Public | Clock-sync helper (timestamp only) |

### 2.2 Navigation findings

1. **No home/section navigation in the staff/student header (highest-impact UX issue).**
   `src/components/role-navigation.tsx` renders the title as plain text (not a link) and
   accepts `children` nav links that **no layout ever passes** (`(staff)/layout.tsx`,
   `(student)/layout.tsx`). The only header links are Change password, language, logout.
   Users reach role homes via the post-login redirect or the browser back button.
2. **Change-password link is shown to students** (`role-navigation.tsx` is shared;
   `(student)/layout.tsx` uses it), but `/change-password` requires a staff role —
   students clicking it are bounced back to `/student`. Confusing dead end.
3. **Pages with no back/home link:** teacher session **edit** page (no links at all),
   teacher **run** page (only “open display”), teacher **new session** page (no cancel/back),
   **observer session** page (no links — and the printable paper-forms page it may access
   has no link from the observer UI), change-password page, sessions list, admin subpages
   (classes link to students; students page has no link back to classes/admin except header).
4. **Placeholder dead ends:** `/staff` (EmptyState only, no actions) and `/display`
   (fake `—`/`--:--` timer + EmptyState) are reachable only by typed URL and do nothing.
   `/display/[sessionId]` also requires a **teacher login on the display device** — workable
   but adds classroom friction; there is no session picker.
5. **Teacher dashboard quick-anchor links** (`teacher/page.tsx`, `SessionDashboardLinks`)
   list only groups/activities/tests/students, while the session page itself also has
   alerts/notes/evidence anchors and report/paper-forms links not surfaced from home.
6. Positive: supervisor flow is the most complete (filters in URL, report + back links,
   summary print page); login ↔ join cross-links exist; observer home → session works.

## 3. Requirement coverage (FR-01…FR-29, NFR-01…NFR-05)

Status: **Implemented** = code complete and unit-verified · **Partial** = works with gaps ·
**Unverified** = built but acceptance not yet executed live. E2E specs exist but are fixture-gated (see `docs/acceptance-report.md`).

| ID | Status | Evidence |
| --- | --- | --- |
| FR-01 Classes/students + CSV import | Implemented | `features/students/actions.ts`, admin pages |
| FR-02 Session creation (title/date/class/teacher/measurement/times) | Implemented | `features/lessons/actions.ts`, `teacher/sessions/new` |
| FR-03 Groups balanced/manual + attendance | Implemented | `set_session_groups` RPC, `group-planner.tsx`, planning tests |
| FR-04 Templates + copy activities without results | Implemented | `lessons/actions.ts` copy/template (activities + questions; results/files excluded) |
| FR-05 Session states + approval lock + audit reason | Implemented | DB guards/triggers, `features/reports/actions.ts`, approval RPC |
| FR-06 Central adjustable timer, transitions, time-change log | Implemented | `transition_session_timer` RPC, `timer-actions.ts`, timer tests |
| FR-07 Display: group/current/next/remaining + cues | Implemented | `session-display-board.tsx` (text+icon cues, optional sound) |
| FR-08 Realtime sync + restore after refresh/reconnect | Unverified | `use-realtime-session.ts` + polling fallback; live restore only in gated AT-02 |
| FR-09 Traditional pre-measurement without rotations | Implemented | `mode='traditional'` timer phase, assessment phase flow |
| FR-10 Activity per station + files/links | Implemented | `features/activities/*`, private bucket + signed URLs |
| FR-11 Digital MCQ/TF builder, practice auto-grading, SRS seed | Implemented | `question-builder.tsx`, `seed-data.ts`, grading tests |
| FR-12 Kahoot link + manual results (`kahoot_manual`) | Implemented | Digital workspace Kahoot entry, hardening RPC |
| FR-13 Movement steps/tools/safety + participation records | Implemented | Activity workspace + observer panel; student view is read-only prompt |
| FR-14 Writing worksheet/print + optional text + manual score | Implemented | Writing station in student view, teacher grading |
| FR-15 Individual final task (completed + on-time) | Implemented | `individual_tasks`, completion in quick-entry grid |
| FR-16 Pre/post tests /10, auto-closed + manual open, hidden key | Implemented | Assessments feature; RPC/RLS masking verified in Task 9A |
| FR-17 Attempts linked (student/session/test, time, status, score); paper source; no zero | Implemented | `submissions`/`scores`, `record_paper_assessment_result`, quick-entry rules |
| FR-18 Quick-entry grid (attendance/completion/score) | Implemented | `quick-entry-grid.tsx` + `saveQuickEntryRowAction`, tests |
| FR-19 Observation card 12:40–13:00 slots + fixed sample | Implemented | `observation-card.tsx` + Zustand buffer, buffer tests |
| FR-20 Alert log (group/excluded/window counts) | Implemented | `features/redirections/*`, classification tests |
| FR-21 Denominators + “Not available” | Implemented | `features/kpi/kpi.ts`, report/comparison components |
| FR-22 Pre/post comparison (all + paired) | Implemented | `getComparisonData`, comparison component |
| FR-23 Redirection reduction (pre > 0 only) | Implemented | `redirectionReduction`, KPI tests (AT-04/05) |
| FR-24 Qualitative notes, 4 axes, filters | Implemented | `features/notes/*` |
| FR-25 Evidence bucket, kinds, no-improvement + suggested changes | Implemented | `features/evidence/*`, signed URLs |
| FR-26 Per-session report with missing-data flags | Implemented | `SessionReport`, teacher/supervisor report routes |
| FR-27 Supervisor impact dashboard (charts, URL filters) | Implemented | `/supervisor`, `impact-charts.tsx` (Recharts) |
| FR-28 CSV/Excel/printable exports, codes only, formula-safe | Implemented | `/api/exports`, `features/reports/export.ts`, `xlsx.ts` |
| FR-29 Review/approval, locked results, audit with reason | Implemented | Approvals trigger + `correct_approved_score` RPC, audit history in report |
| NFR-01 RTL/responsive/touch/readable display | Partial | Strong basics (see §4); gaps: no loading/error boundaries, header navigation, long teacher page |
| NFR-02 HTTPS, secure passwords, server authz, class isolation | Partial | Code complete (RLS, roles, hashed auth, headers); production HTTPS/URL config is a go-live verification |
| NFR-03 Data minimisation, protected attachments, retention | Partial | Codes-only exports, private buckets, headers; retention periods still draft pending school approval |
| NFR-04 Input/file validation, idempotency, save feedback, paper fallback | Implemented | Client request ids everywhere, magic-byte checks, print forms; AT-07 gated |
| NFR-05 Backups + concurrent-load readiness | Partial | Runbook + `pg_dump` script + gated load spec written; restore drill and load run not yet executed |

## 4. UI/UX review

**Strengths (with examples):** consistent design system in `src/components/ui` (Button/Input/Select all `min-h-12` with visible focus rings); logical CSS properties (`ps/pe/ms/text-start`) used across pages so RTL mirroring is mostly automatic; display board timer is genuinely classroom-readable (`text-8xl` → `sm:text-[min(30vw,20rem)]`, tabular numerals, `session-display-board.tsx:65`); observation tap targets are large with symbol+text (not colour-only, `observation-card.tsx`); numeric codes use Latin digits (`dir="ltr"` spans, `numberingSystem:'latn'` formatters) per project rules; toasts communicate save success/failure on every form.

**Issues:**
- **Typography:** both Arabic (4 weights, woff2) and Latin (`.woff`, not woff2 — `layout.tsx:22-30`) fonts are declared on every page regardless of locale; the body stack puts Arabic first even for English, so English pages still download Arabic faces. File: `src/app/[locale]/layout.tsx`.
- **Colour/contrast:** palette is disciplined (teal-800 primary, slate text); small `text-slate-500/600` captions on slate-50 are borderline for small text. Badges are uniform teal (`badge.tsx`) — status rows rely on text labels rather than colour, which is good for a11y but visually flat (e.g. alert buckets in `alert-log.tsx` all look identical except text).
- **Tables:** wide tables scroll horizontally on phones (`overflow-x-auto` in report/roster) — acceptable, but the teacher session page is one very long scroll with anchor chips that are not sticky (`teacher/sessions/[sessionId]/page.tsx`).
- **Empty/loading/error states:** the shared `EmptyState` component is used in only 2 places (both placeholder pages); real lists use ad-hoc `<p>` text (e.g. `alert-log.tsx` “noAlerts”). There are **no `loading.tsx` or `error.tsx` files anywhere**, so navigation waits for all server queries and failures fall back to the default Next error page. The student view has an inline “loading” line; staff pages have none.
- **Forms:** labels wrap controls consistently and repeated-field selects carry `aria-label` with the student code — good. Gaps: raw `<textarea>`s lacked focus styles until the Task 9A global rule; most numeric inputs don’t set `inputMode="decimal"` (only the quick-entry score does); the evidence checkbox is well-sized (`min-h-12` label) but label text remains small.
- **Mobile layout:** grids collapse sensibly (`md:grid-cols-2/6`, stacked cards in quick-entry/observation). The supervisor dashboard filter row wraps acceptably. The longest risk is the teacher session page (five workspaces on one page) — usable on tablet, heavy on phone.
- **Accessibility basics:** `aria-pressed` on toggles/taps, status `role="status"` on sync/timer states, labelled groups — good. Missing: the countdown itself is not in a live region (deliberate for display, but student timer is silent to screen readers); skip-link absent; the movement reminder emoji+text is fine. Chart bars have text alternatives via the adjacent comparison tables — good.

## 5. Performance review

1. **No `loading.tsx` / Suspense boundaries anywhere** (`src/app/**/loading.tsx`: none). Every staff navigation blocks on all server queries for that page. Highest-impact perf/UX item.
2. **Duplicate current-user fetch per request:** staff/student layouts call `requireRole` and most pages call it again; `getCurrentUser` does `auth.getUser()` + a `profiles` select each time (`src/lib/auth/server.ts:18-46`). Cache per-request with React `cache()`.
3. **Sequential waterfalls:** teacher session page awaits planning first, then a parallel batch (`page.tsx:19-28` — justified for the ownership check, but planning itself re-queries `sessions` for `class_id` it already selected, `lessons/queries.ts:17-18`). Supervisor page: assignments → classes → parallel batch (dependent, unavoidable) — fine. `loadSessionRaw` correctly parallelises; the redirections query inside it adds a follow-up students lookup (`redirections/queries.ts`) — minor.
4. **Client bundle:** 32 `'use client'` files. Most are justified forms/realtime. Recharts ships only on `/supervisor` (route-split) — acceptable; `next/dynamic` lazy-loading would trim first paint there. The root layout wraps everything in `NextIntlClientProvider` + `ToastProvider`, so every page carries i18n+toast client JS.
5. **Fonts:** see §4 — both families load on all pages; Latin faces are `.woff` (larger than woff2) and Arabic includes weight 500 which the UI barely uses.
6. **Database indexes:** core join/filter paths are indexed (sessions by class/date, students by class/code, participants by auth user, submissions/observations/redirections/audit by session). **Missing:** `activity_submissions(session_id, submitted_at)`, `activity_participation(session_id)`, `qualitative_notes(session_id, created_at)`, `evidence(session_id, created_at)`, `timer_events(session_id, created_at)` — every report/export/list query filters these by session and will seq-scan as data grows.
7. **Realtime/polling:** student/display subscribe to `session_state`+`rotations` with a polling fallback (`use-realtime-session.ts`) — reasonable; the 1 s clock interval is local only. The student content fetch fires on phase change only — good.
8. **Exports/dashboard:** export handler loads full session raws sequentially per session (`getExportSessions` loop) — fine at class scale (20 students), worth parallelising if sessions multiply.

## 6. Top 15 improvements (impact vs effort)

| # | Improvement | Impact | Effort |
| --- | --- | --- | --- |
| 1 | Add real navigation to `RoleNavigation` (role home link + section links per role; hide Change-password from students) | High | Low |
| 2 | Add `loading.tsx` (and `error.tsx`) per route group with skeleton cards | High | Low |
| 3 | Cache `getCurrentUser` per request with React `cache()` | High | Low |
| 4 | Add missing session indexes (activity_submissions, participation, notes, evidence, timer_events) via migration | High | Low |
| 5 | Run fixture-gated acceptance suites on staging (AT-01 SQL + AT-01/02/03/06/07 Playwright) | High | Medium |
| 6 | Execute backup restore drill + record result (runbook) | High | Medium |
| 7 | Load-gate fonts by locale (Arabic faces only for `ar`, Inter woff2 for `en`; drop weight 500 if unused) | Medium | Low |
| 8 | Back links on edit/new/run/observer-session/admin subpages; link paper-forms from observer page | Medium | Low |
| 9 | Remove or repurpose placeholder pages `/staff` and `/display` (session picker for display) | Medium | Low |
| 10 | Unify empty states via `EmptyState`; add `inputMode="decimal"` to score inputs | Medium | Low |
| 11 | Run the staging load scenario (20 students + staff + display) and record timings | Medium | Medium |
| 12 | Lazy-load Recharts (`next/dynamic`) on `/supervisor` | Medium | Low |
| 13 | Remove duplicate `sessions` re-query in `getSessionPlanning`; parallelise export session loading | Low | Low |
| 14 | Approve retention periods with the school and finalise `docs/DATA-RETENTION.md`; verify backup window in dashboard | Medium | Low (decision, not code) |
| 15 | Timer `aria-live` announcement strategy for student view (polite, phase changes only) | Low | Low |
