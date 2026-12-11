import type { createClient } from './server';

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Looks up a row by its idempotency column (Task 7B migration). `.filter`
// accepts the column by name without a cast.
export async function findByClientRequestId(
  supabase: Supabase,
  table: 'redirections' | 'qualitative_notes' | 'evidence',
  clientRequestId: string,
): Promise<{ id: string; session_id: string } | null> {
  const { data } = await supabase.from(table).select('id,session_id').filter('client_request_id', 'eq', clientRequestId);
  return data?.[0] ?? null;
}

// Shared assigned-observer session guard for field-record actions (FR-20/24/25).
export async function loadObserverSession(supabase: Supabase, userId: string, sessionId: string) {
  const { data: session } = await supabase.from('sessions').select('id,class_id,approved_at').eq('id', sessionId).maybeSingle();
  if (!session) return null;
  const { data: assignment } = await supabase.from('class_assignments')
    .select('profile_id').eq('profile_id', userId).eq('class_id', session.class_id).eq('role', 'observer').maybeSingle();
  return assignment ? session : null;
}
