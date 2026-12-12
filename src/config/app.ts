import packageJson from '../../package.json';

export const APP_NAME_AR = 'WE طور سيناء';
export const APP_NAME_EN = 'WE Tur Sinai';
export const APP_TAGLINE_AR = 'إدارة محطات التعلم وقياس التركيز داخل الحصة';
export const APP_TAGLINE_EN = 'Run learning stations and measure focus in the lesson';
export const SCHOOL_AR = 'مدرسة WE للتكنولوجيا التطبيقية · طور سيناء';
export const SCHOOL_EN = 'WE School of Applied Technology · Tur Sinai';
export const APP_VERSION: string = packageJson.version;

/**
 * Brand identity (Task J1): shield purple primary + deep indigo-violet,
 * one warm amber accent. Used by metadata/viewport and the web manifest
 * (public/brand/manifest.webmanifest mirrors theme/background values).
 */
export const BRAND_COLORS = {
  primary: '#6E2380',
  deep: '#4E3380',
  accent: '#EE8F1F',
  themeLight: '#6E2380',
  themeDark: '#140D1F',
  backgroundLight: '#FBF9FD',
  backgroundDark: '#140D1F',
} as const;

export function appName(locale: string): string {
  return locale === 'en' ? APP_NAME_EN : APP_NAME_AR;
}

export function appTagline(locale: string): string {
  return locale === 'en' ? APP_TAGLINE_EN : APP_TAGLINE_AR;
}

export function schoolName(locale: string): string {
  return locale === 'en' ? SCHOOL_EN : SCHOOL_AR;
}

/** Short commit id for footers/exports, when the deployment provides one. */
export function appCommitId(): string | null {
  const raw = process.env.NEXT_PUBLIC_APP_COMMIT;
  return raw ? raw.slice(0, 7) : null;
}
