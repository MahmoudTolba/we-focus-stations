'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/** Thin top progress bar driven by pathname/search changes and link clicks. */
export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [active, setActive] = useState(false);
  const timer = useRef<number | null>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setActive(true);
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setActive(false), 450);
    return () => { if (timer.current != null) window.clearTimeout(timer.current); };
  }, [pathname, searchParams]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href]');
      if (!anchor) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin === window.location.origin && !url.pathname.startsWith('/api/')) setActive(true);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-1">
    <div className={`h-full bg-brand-700 transition-all duration-300 ${active ? 'w-2/3 opacity-100' : 'w-full opacity-0'}`} />
  </div>;
}
