# Design tokens (Task J1 brand re-theme)

Source of truth: `src/app/globals.css`. Components must use the semantic
tokens (`brand-*`, `accent-*`, `success-*`, `warning-*`, `danger-*`,
`surface`, `surface-muted`, `ink`, `muted`, `line`, `stage`, `paper`) —
no hardcoded colours in components. Brand constants for metadata/manifest
live in `BRAND_COLORS` (`src/config/app.ts`).

## Brand scale (shield purple)

Primary `#6E2380` (brand-700), deep indigo-violet `#4E3380` (brand-900):

| Token | Light | Dark flip |
| --- | --- | --- |
| brand-50 | `#FAF4FC` | — |
| brand-100 | `#F4E9F8` | — |
| brand-200 | `#E8D2F1` | — |
| brand-300 | `#D8ABE8` | — |
| brand-400 | `#C078D6` | — |
| brand-500 | `#A647C0` | — |
| brand-600 | `#8A2FA8` | `#C98FDC` (text/links) |
| brand-700 | `#6E2380` | `#D3A6E3` (text/links/focus/charts) |
| brand-800 | `#622B7A` | `#8A2FA8` (primary-button fill, white text) |
| brand-900 | `#4E3380` | — |
| brand-950 | `#2E1745` | — |

Accent (warm amber, sparing — running states, timer numerals, highlights):
accent-50 `#FEF6E8`, accent-400 `#F6A83C`, accent-500 `#EE8F1F`,
accent-600 `#C96A0A`, accent-700 `#9A5B00`. Success/warning/danger scales
are unchanged and stay distinct from the brand colour.

Surfaces: light — app bg `#FBF9FD`, surface `#FFFFFF`, muted surface
`#F5F0FA`, ink `#2B1E35`, muted ink `#5F5169`, line `#9878B4`.
Dark — app bg `#140D1F`, surface `#20162E`, muted surface `#2C1F40`,
ink `#F3EDF8`, muted ink `#BFA9D4`, line `#7A5F99` (deep violet-black,
never pure black). Always-dark panels (timer/display) use `stage`
`#17102A` with `paper` `#FFFFFF` cards. Printing forces the light values.

Logo: `src/components/brand/logo.tsx` over `public/brand/logo.png`
(source is 447 px — never displayed above 192 CSS px). On dark `stage`
backgrounds the mark sits on a light tile (`tile` variant).

## Verified contrast pairs (WCAG, computed 2026-12-12)

Text pairs require ≥ 4.5:1; non-text (focus rings, borders, chart bars)
≥ 3:1. All 43 pairs pass:

### Light theme

| Pair | Ratio |
| --- | --- |
| ink on surface / app bg / muted surface | 15.67 / 14.98 / 13.98 |
| muted ink on surface / app bg / muted surface | 7.32 / 7.00 / 6.53 |
| white on brand-800 (primary button) | 9.79 |
| white on brand-900 (hover) | 9.96 |
| brand-700 text/links on surface | 9.48 |
| brand-800 text on surface | 9.79 |
| brand-600 text on surface | 6.88 |
| brand-900 on brand-50 (badge/nav active) | 9.20 |
| brand-900 on brand-100 (avatar) | 8.47 |
| success-700 on success-50 / on surface | 7.26 / 7.66 |
| warning-700 on warning-50 | 7.21 |
| danger-700 on danger-50 | 7.97 |
| danger-600 on surface | 6.57 |
| accent-700 on accent-50 (running badge) | 5.05 |
| focus ring brand-700 on surface (non-text) | 9.48 |
| border line on surface (non-text) | 3.70 |
| chart bar brand-700 on surface (non-text) | 9.48 |

### Dark theme

| Pair | Ratio |
| --- | --- |
| ink on surface / app bg / muted surface | 15.04 / 16.51 / 13.27 |
| muted ink on surface / app bg / muted surface | 8.10 / 8.89 / 7.15 |
| white on brand-800 dark fill `#8A2FA8` (primary button) | 6.88 |
| brand-700 dark `#D3A6E3` text/links on surface | 8.50 |
| brand-600 dark `#C98FDC` text on surface | 6.95 |
| brand-300 text on surface (`dark:` variants) | 8.97 |
| brand-100 text on surface (`dark:` variants) | 14.69 |
| badge pills (brand/success/warning/danger/accent on their 50 tints, unchanged in dark) | 9.20 / 7.26 / 7.21 / 7.97 / 5.05 |
| timer accent-400 numerals on stage | 9.25 |
| white on stage (display/run panels) | 18.36 |
| focus ring brand-700 dark on surface (non-text) | 8.50 |
| chart bar brand-700 dark on surface (non-text) | 8.50 |
| border line on surface dark (non-text) | 3.23 |

Charts (Recharts, `impact-charts.tsx`) read `var(--color-brand-700)`,
`var(--color-line)`, `var(--color-muted)`, `var(--surface)`/`var(--text)`
so they follow both themes; the chart container is forced `dir="rtl"`.
Toasts use the success/danger scales above (`role=alert`/`status`).
