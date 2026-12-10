import createMiddleware from 'next-intl/middleware';
import type { NextRequest } from 'next/server';
import { routing } from '@/i18n/routing';
import { refreshSupabaseSession } from '@/lib/supabase/middleware';

const handleI18n = createMiddleware(routing);

export async function proxy(request: NextRequest) {
  const refreshed = await refreshSupabaseSession(request);
  const localized = handleI18n(request);

  // Preserve refreshed auth cookies and cache protections across locale redirects/rewrites.
  refreshed.cookies.getAll().forEach((cookie) => localized.cookies.set(cookie));
  for (const header of ['Cache-Control', 'Expires', 'Pragma']) {
    const value = refreshed.headers.get(header);
    if (value) localized.headers.set(header, value);
  }
  return localized;
}

export const config = {
  matcher: ['/((?!api|trpc|_next|_vercel|.*\\..*).*)'],
};
