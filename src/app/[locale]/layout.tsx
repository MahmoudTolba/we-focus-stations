import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getLocale, getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { getDirection } from '@/i18n/locale';
import { appName, appTagline, BRAND_COLORS } from '@/config/app';
import { cookies } from 'next/headers';
import { parseThemeCookie, THEME_COOKIE_NAME } from '@/lib/theme';

const THEME_INIT_SCRIPT = `try{var m=(document.cookie.match(/(?:^|; )${THEME_COOKIE_NAME}=([^;]*)/)||[])[1];var mode=m?decodeURIComponent(m):'system';if(mode==='dark'||(mode!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}`;
import { ToastProvider } from '@/components/ui/toast';
import { NavigationProgress } from '@/components/navigation-progress';
import '../globals.css';

// display:swap + preload:false — fonts download on demand per glyph script
// instead of both families being preloaded on every page.
const arabicFont = localFont({
  src: [
    { path: '../../../node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../../../node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../../../node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-arabic',
  display: 'swap',
  preload: false,
});
const latinFont = localFont({
  src: [
    { path: '../../../node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../../../node_modules/@fontsource/inter/files/inter-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../../../node_modules/@fontsource/inter/files/inter-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-latin',
  display: 'swap',
  preload: false,
});

export function generateStaticParams() { return routing.locales.map((locale) => ({ locale })); }

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: BRAND_COLORS.themeLight },
    { media: '(prefers-color-scheme: dark)', color: BRAND_COLORS.themeDark },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  const locale = await getLocale();
  const title = `${appName(locale)} · ${appTagline(locale)}`;
  const description = t('description');
  return {
    title,
    description,
    manifest: '/brand/manifest.webmanifest',
    icons: {
      icon: [
        { url: '/brand/favicon.ico', sizes: 'any' },
        { url: '/brand/logo-32.png', sizes: '32x32', type: 'image/png' },
        { url: '/brand/logo-192.png', sizes: '192x192', type: 'image/png' },
      ],
      apple: '/brand/logo-180.png',
    },
    openGraph: {
      title,
      description,
      images: [{ url: '/brand/og-image.png', width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/brand/og-image.png'],
    },
  };
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();
  const initialMode = parseThemeCookie((await cookies()).get(THEME_COOKIE_NAME)?.value);
  const ct = await getTranslations('common');
  const skipLabel = ct('skipToContent');
  return <html lang={locale} dir={getDirection(locale)} suppressHydrationWarning className={`${arabicFont.variable} ${latinFont.variable} ${initialMode === 'dark' ? 'dark' : ''}`}>
    <head><script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} /></head>
    <body className="font-sans antialiased" style={{ fontFamily: "var(--font-arabic), var(--font-latin), sans-serif" }}>
      <NextIntlClientProvider messages={messages}><ToastProvider>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-[80] focus:inline-flex focus:min-h-12 focus:items-center focus:rounded-xl focus:bg-brand-800 focus:px-4 focus:font-semibold focus:text-white">{skipLabel}</a>
        <NavigationProgress />{children}
      </ToastProvider></NextIntlClientProvider>
    </body>
  </html>;
}
