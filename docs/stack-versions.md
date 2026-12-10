# Foundation stack versions

Exact versions selected for the initial foundation, reviewed against the current registry/release information on 2026-12-09. Releases newer than 14 days were excluded. `package.json` and the committed npm lockfile are authoritative for installed versions.

| Package | Version | Purpose |
| --- | ---: | --- |
| next | 16.4.6 | App Router framework |
| react / react-dom | 19.2.3 | UI runtime and renderer |
| typescript | 5.9.3 | Strict TypeScript |
| tailwindcss / @tailwindcss/postcss | 4.3.3 | Styling |
| @fontsource/ibm-plex-sans-arabic / @fontsource/inter | 5.3.0 / 5.3.0 | Locally bundled Arabic and Latin fonts via `next/font/local` |
| next-intl | 4.15.3 | Locale routing and messages |
| @supabase/ssr | 0.12.7 | Cookie-aware Supabase clients |
| @supabase/supabase-js | 2.114.0 | Supabase client, required by `@supabase/ssr@0.12.7` |
| supabase (CLI) | 2.62.10 | Database type generation |
| zustand | 5.0.9 | Shared client state when needed |
| react-hook-form | 7.68.0 | Forms |
| @hookform/resolvers | 5.2.2 | Zod integration |
| zod | 4.1.12 | Runtime schemas |
| recharts | 3.5.1 | Charts |
| eslint / eslint-config-next | 9.39.1 / 16.4.6 | Linting |
| vitest / @vitejs/plugin-react | 4.0.14 / 5.1.2 | Unit tests |
| @playwright/test | 1.57.0 | Browser tests |
| @testing-library/react / jest-dom | 16.3.0 / 6.9.1 | Component test utilities |
| jsdom | 27.2.0 | DOM test environment |

The release hold applies to new dependency additions and upgrades as well. Recheck publish dates and compatibility before changing these pins.
