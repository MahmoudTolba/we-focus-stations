import 'server-only';

import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';

type RateLimitRpc = {
  rpc(name: 'consume_join_attempt', args: { p_ip_hash: string }): Promise<{ data: boolean | null; error: unknown | null }>;
};

export async function consumeJoinAttempt(): Promise<boolean> {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get('x-real-ip')
    ?? requestHeaders.get('x-vercel-forwarded-for')
    ?? requestHeaders.get('x-forwarded-for');
  const ip = forwarded?.split(',').map((value) => value.trim()).filter(Boolean).at(0) ?? 'unknown';
  const hash = createHash('sha256').update(ip).digest('hex');
  const client = createAdminClient() as unknown as RateLimitRpc;
  const { data, error } = await client.rpc('consume_join_attempt', { p_ip_hash: hash });
  if (error || data === null) throw new Error('Join throttling is unavailable.');
  return data;
}
