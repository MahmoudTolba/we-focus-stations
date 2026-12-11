import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getLocale, getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { getDirection } from '@/i18n/locale';
import { appName, appTagline } from '@/config/app';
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

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata');
  const locale = await getLocale();
  return { title: `${appName(locale)} · ${appTagline(locale)}`, description: t('description') };
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();
  return <html lang={locale} dir={getDirection(locale)} className={`${arabicFont.variable} ${latinFont.variable}`}>
    <body className="font-sans antialiased" style={{ fontFamily: "var(--font-arabic), var(--font-latin), sans-serif" }}>
      <NextIntlClientProvider messages={messages}><ToastProvider><NavigationProgress />{children}</ToastProvider></NextIntlClientProvider>
    </body>
  </html>;
}
