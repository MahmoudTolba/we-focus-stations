# Performance notes (Task C)

## What changed

- **Auth lookup cached per request.** `getCurrentUser` is wrapped in React
  `cache()`, so the layout and page share one `auth.getUser()` + profile
  query per request. `getUser()` stays (full JWT validation) because
  `requireRole` is a security decision; the middleware refresh already uses
  the cheaper `getClaims()` from `@supabase/ssr` (local JWKS validation, no
  network call per request).
- **Parallel data fetching** on heavy pages (teacher dashboard/session/run,
  observer, supervisor, reports) via `Promise.all`, and narrowed column
  lists instead of `select('*')` for session state/rotations/activities.
  Removed a duplicate `sessions` query in `getSessionPlanning`.
- **Loading & error boundaries:** `loading.tsx` skeletons plus localized
  `error.tsx`/`not-found.tsx` for every route group; the supervisor
  recent-lists are behind a `Suspense` boundary so the dashboard header,
  filters, and charts render first.
- **Navigation feel:** sidebar links `prefetch`, a thin top progress bar
  (`NavigationProgress`) driven by route changes and link clicks. Submit
  buttons already carry pending/disabled state (verified incl. logout);
  no double submits.
- **Less client JS:** Recharts and the two heavy teacher workspaces
  (activities/assessments) load via `next/dynamic`. Remaining heavy client
  parts are the justified ones: timer/realtime, quiz-taking, observation
  tap UI, and form workspaces.
- **Fonts:** `display: swap` kept; `preload: false` so Arabic/Latin faces
  download on demand per glyph script instead of both on every page;
  Latin faces switched `.woff` → `.woff2`; unused Arabic 500 weight dropped.
- **Config:** `compress: true`, `poweredByHeader: false`,
  `optimizePackageImports: ['recharts']`.
- **Database indexes** (migration `20261211190000_performance_indexes.sql`,
  indexes only — apply with `supabase db push`): `activity_submissions`,
  `activity_participation`, `qualitative_notes`, `evidence`, `timer_events`
  by session; `redirections(session_id, at_time)`;
  `submissions(assessment_id, student_id)`; `assessments(session, kind, date)`.
  Existing indexes already cover `students(class_id, code)`,
  `sessions(class_id, session_date)`, participants, observations
  (slot+student unique), group_members (session+group), and scores uniques.
- **Realtime:** the hook unsubscribes (`removeChannel`) on unmount and only
  polls (4 s) while the websocket is not `SUBSCRIBED`.

## Measuring

```powershell
npm run build   # compare route sizes (First Load JS) before/after
npm start       # production server, then use browser DevTools:
                #  - Network: JS/CSS chunk sizes per route; font downloads per locale
                #  - Performance/Lighthouse on /ar/teacher/sessions/<id> and /ar/supervisor
npx playwright test e2e/load-session.spec.ts   # staging only, 24 clients (see spec header)
```

Record against the same staging dataset before/after a change; cold-cache
numbers after a fresh deploy are the comparable baseline.

## Region dependence

Round trips dominate server-query latency: Supabase in **Frankfurt (EU)**
with Vercel functions pinned to **`fra1`** keeps each PostgREST/Auth call to
a few milliseconds cross-region. Running Vercel in another continent adds
~30–100 ms per query and is multiplied by the parallel fan-out on heavy
pages. Browser-to-edge distance matters less (static assets are CDN-served);
the Supabase ↔ Vercel region pairing is the one to keep aligned.

## Responsive and theme checklist

- Widths to verify (Arabic RTL + English LTR, light + dark): 360, 390, 768, 1024, 1440 px.
- No horizontal page scroll at any width (`overflow-x: clip` guard; wide
  tables scroll inside their own container). Guarded by
  `e2e/responsive.spec.ts` (public pages, no fixtures).
- Logical properties everywhere (`ps/pe/ms/me/border-s/e/start/end`);
  arrows mirror in RTL (`rtl:-scale-x-100`); numbers stay Latin digits.
- Touch targets ≥ 44 px (`min-h-12` controls, `min-h-10` small chips);
  inputs are 16 px (`text-base`) so iOS does not zoom on focus.
- Sidebar collapses on `lg` (cookie-persisted), drawer below `lg` traps
  focus, closes on Escape and route change; safe-area padding on fixed bars.
- Breadcrumbs truncate middle levels below 480 px; footer stacks.
- Headings use `clamp()` tokens (`text-page-title`); display timer uses
  `clamp(4rem, 20vw, 20rem)` + `dvh` and never scrolls.
- Theme: cookie + pre-paint script (no flash); print forces light tokens;
  under `prefers-reduced-motion` all transitions/animations are effectively off.
