# Changelog

## Unreleased

- Lesson length 45 → 50 minutes everywhere: default phase durations (setup 12m, exit 6m, assessment 6m, feedback 3m; stations stay 5–7m), session form end default 13:20, SRS §6 timeline, landing timeline, and the fixed observation/alert window shifted to 12:42–13:02 (default slots 12:46/12:51/12:56/13:01). Requires migration `20261211280000_lesson_50_minutes.sql`.
- Landing copy rewrite (Task J3): plain, factual Arabic/English copy from the SRS (lesson timing, groups, stations, KPIs), new tagline and meta descriptions, trust list merged into Roles as one privacy line. Before/after inventory in `docs/landing-copy.md`.
- Staff sidebar refinement (Task I2): 32px logo mark in the shell header, prominent user card under the header (full name wraps to two lines, menu with profile/password/logout), equal 40px footer toolbar buttons, and reduced-motion-safe collapse transitions.
- Landing page redesign (Task J2): editorial Arabic-first page with a live-style classroom display sample, join-code strip, 45-minute lesson timeline with the Latin-square rotation grid, stations/measurement/roles sections and privacy notes — all from SRS facts, no invented claims.
- Brand identity (Task J1): app re-themed from teal to the school shield purple (`#6E2380`/`#4E3380`) with a warm amber accent for running/timer states; logo component in headers, footers, displays and print headers; favicons, web manifest, theme-color and OG/Twitter metadata. Verified token contrast pairs are documented in `docs/design-tokens.md`.
- Student rejoin and join throttling (Task K): a student can rejoin from a new browser/device with the same codes (newest connection wins, superseded device gets a calm message), failed attempts only are throttled per IP / student code / join code with retry-after guidance, and teachers get a Student connections panel (last join, rejoins, reset connection, clear lock) on the session page.
- Sidebar redesign: prominent user card with greeting, initials avatar and dropdown menu (profile / password / logout), icon navigation grouped by section, compact footer toolbar with version, and a 72px collapsed rail.
- Profile display names now come from the user's own account (trimmed name → email local part → “User”), never a role word; profile triggers no longer default to “Student”, and every user can edit their own display name at **My profile**.
- Light / dark / system theme with a cookie-persisted toggle in every header; semantic design tokens for both themes and forced-light printing.
- Responsive refinement: collapsible lg sidebar with mobile drawer, truncated breadcrumbs, no horizontal page scroll, fluid display typography, stacked-card tables, and a sticky observer tap header.
- Staff app shell with role-based sidebar/drawer navigation, breadcrumbs, page headers, and a branded footer.
- Visual polish: design-token UI kit (button sizes/danger variant, field states, status badges, tabs, skeleton), teacher dashboard session cards, session stepper, supervisor KPI cards.
- Security hardening: RPC-only student submissions, tightened activity-file storage reads, security headers.

## v0.1.0

- Initial release: classes/students, session planning with balanced groups, three-station rotation with central timer and classroom display.
- Activities per station (digital auto-graded practice, movement prompts, written worksheets), Kahoot links with manual results, individual final task.
- Pre/post tests out of 10 with hidden answer keys until closing; paper-result entry and printable fallback forms.
- Quick-entry grid, observer card, alert log, qualitative notes, and evidence uploads.
- KPI engine, per-session reports, supervisor impact dashboard with charts, CSV/Excel exports, and approval with audit trail.
- Backup runbook, acceptance report, and role guides.
