'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/browser';
import { useServerClock } from './use-server-clock';
import type { Database } from '@/types/database';

type SessionState = Database['public']['Tables']['session_state']['Row'];
type Rotation = Database['public']['Tables']['rotations']['Row'];
export type RealtimeStatus = 'connecting' | 'connected' | 'polling';

export function useRealtimeSession(sessionId: string, initialState: SessionState | null, initialRotations: Rotation[]) {
  const supabase = useMemo(() => createClient(), []);
  const [state, setState] = useState<SessionState | null>(initialState);
  const [rotations, setRotations] = useState<Rotation[]>(initialRotations);
  const [status, setStatus] = useState<RealtimeStatus>('connecting');
  const { sync: syncClock } = useServerClock();

  const refresh = useCallback(async () => {
    const [{ data: nextState }, { data: nextRotations }] = await Promise.all([
      supabase.from('session_state').select('*').eq('session_id', sessionId).maybeSingle(),
      supabase.from('rotations').select('*').eq('session_id', sessionId).order('round'),
    ]);
    setState(nextState);
    setRotations(nextRotations ?? []);
  }, [sessionId, supabase]);

  useEffect(() => {
    let active = true;
    let connected = false;
    const refetch = () => { if (active) void refresh(); };
    const channel = supabase.channel(`session-live-${sessionId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'session_state', filter: `session_id=eq.${sessionId}` }, refetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rotations', filter: `session_id=eq.${sessionId}` }, refetch)
      .subscribe((channelStatus) => {
        if (!active) return;
        if (channelStatus === 'SUBSCRIBED') {
          connected = true;
          setStatus('connected');
          refetch();
          void syncClock();
        } else {
          connected = false;
          setStatus('polling');
        }
      });
    const poll = window.setInterval(() => { if (!connected) refetch(); }, 4_000);
    return () => {
      active = false;
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [refresh, sessionId, supabase, syncClock]);

  return { state, rotations, status, refresh };
}
