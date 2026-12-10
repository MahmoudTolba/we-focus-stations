'use client';

import { useCallback, useEffect, useState } from 'react';

export function useServerClock() {
  const [offsetMs, setOffsetMs] = useState(0);
  const [synchronized, setSynchronized] = useState(false);

  const sync = useCallback(async (knownServerTime?: string) => {
    try {
      let serverTime: number;
      if (knownServerTime) serverTime = Date.parse(knownServerTime);
      else {
        const response = await fetch('/api/time', { cache: 'no-store' });
        if (!response.ok) return;
        const data = (await response.json()) as { now: number };
        serverTime = data.now;
      }
      if (!Number.isFinite(serverTime)) return;
      setOffsetMs(serverTime - Date.now());
      setSynchronized(true);
    } catch {
      // Keep the last server offset when offline; the timer still derives from persisted server timestamps.
    }
  }, []);

  useEffect(() => {
    const initialSync = window.setTimeout(() => void sync(), 0);
    const interval = window.setInterval(() => void sync(), 30_000);
    return () => { window.clearTimeout(initialSync); window.clearInterval(interval); };
  }, [sync]);

  return { offsetMs, synchronized, sync };
}
