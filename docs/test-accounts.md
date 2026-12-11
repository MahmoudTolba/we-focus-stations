# Test accounts

This document intentionally contains **no passwords**. Passwords are created
interactively by an admin and handed over out-of-band; never write them here,
in tickets, or in commit history.

## Staff accounts (local or staging)

Preferred path — use the app itself:

1. Sign in as an admin (first admin: Supabase dashboard → Authentication →
   Users → confirm the user, then set `profiles.role = 'admin'`).
2. Admin workspace → **Create staff**: email, full name, role, locale, and a
   temporary password chosen by the admin at that moment.
3. Assign the staff member to a class (Staff management → assign class).
4. Hand the temporary password to the person through a secure channel; they
   change it via **Change password** after first login.

## Student accounts

Students have no passwords: join a ready/running session with the temporary
join code + student code (anonymous sign-in). Shared classroom devices use
the in-session student switcher.

## Local seed fixtures (`supabase/seed.sql`)

`supabase db reset` (local only) seeds demo users with `@example.test`
emails and **empty password hashes** (they cannot sign in until a password is
set locally, e.g. via the local Supabase Studio's Auth → Users screen).
Seeded students are ST01–ST20 in class `1B`. Never apply the seed to a
production project.

## Environment variable fixtures for E2E

Playwright specs read credentials from env vars (`E2E_TEACHER_EMAIL`, …) —
see each spec's header. Keep real values in your shell/CI secrets only.
