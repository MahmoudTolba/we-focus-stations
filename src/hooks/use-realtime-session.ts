'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/browser';
import { useServerClock } from './use-server-clock';
import { ROTATION_COLUMNS, SESSION_STATE_COLUMNS } from '@/features/lessons/timer';
import type { Database } from '@/types/database';

export type SessionState = Pick<
  Database['public']['Tables']['session_state']['Row'],
  'session_id' | 'phase' | 'round' | 'active_assessment_id' | 'phase_durations' | 'phase_started_at' | 'paused_at' | 'paused_ms_total' | 'updated_at'
>;
export type Rotation = Pick<Database['public']['Tables']['rotations']['Row'], 'id' | 'group_id' | 'round' | 'station'>;
export type RealtimeStatus = 'connecting' | 'connected' | 'polling';

export function useRealtimeSession(sessionId: string, initialState: SessionState | null, initialRotations: Rotation[]) {
  const supabase = useMemo(() => createClient(), []);
  const [state, setState] = useState<SessionState | null>(initialState);
  const [rotations, setRotations] = useState<Rotation[]>(initialRotations);
  const [status, setStatus] = useState<RealtimeStatus>('connecting');
  const { sync: syncClock } = useServerClock();

  const refresh = useCallback(async () => {
    const [{ data: nextState }, { data: nextRotations }] = await Promise.all([
      supabase.from('session_state').select(SESSION_STATE_COLUMNS).eq('session_id', sessionId).maybeSingle(),
      supabase.from('rotations').select(ROTATION_COLUMNS).eq('session_id', sessionId).order('round'),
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
