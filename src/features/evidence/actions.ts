'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { findByClientRequestId, loadObserverSession } from '@/lib/supabase/client-request';
import { evidenceCreateSchema } from './schemas';
import { evidenceExtension, validateEvidenceFile } from './files';
import type { Database } from '@/types/database';

type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: 'invalid_input' | 'permission_denied' | 'session_locked' | 'save_failed' | 'file_not_allowed' | 'upload_failed' | 'already_exists' };
type ExistingEvidence = { id: string; session_id: string; storage_path: string };

async function findExistingEvidence(supabase: Awaited<ReturnType<typeof createClient>>, clientRequestId: string): Promise<ExistingEvidence | null> {
  const { data } = await supabase.from('evidence').select('id,session_id,storage_path').filter('client_request_id', 'eq', clientRequestId);
  return data?.[0] ?? null;
}

export async function createEvidenceAction(formData: FormData): Promise<ActionResult<{ id: string; signedUrl: string; duplicate: boolean }>> {
  const file = formData.get('file');
  if (!(file instanceof File)) return { ok: false, error: 'invalid_input' };
  const suggestedRaw = String(formData.get('suggestedChanges') ?? '').trim();
  const parsed = evidenceCreateSchema.safeParse({
    sessionId: formData.get('sessionId'),
    clientRequestId: formData.get('clientRequestId'),
    kind: formData.get('kind'),
    studentId: String(formData.get('studentId') ?? '') || null,
    noImprovement: formData.get('noImprovement') === 'on' || formData.get('noImprovement') === 'true',
    suggestedChanges: suggestedRaw || null,
  });
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const headBytes = new Uint8Array(await file.arrayBuffer()).slice(0, 16);
  if (!validateEvidenceFile(file, headBytes)) return { ok: false, error: 'file_not_allowed' };
  const extension = evidenceExtension(file.type);
  if (!extension) return { ok: false, error: 'file_not_allowed' };

  const user = await requireRole('observer');
  const supabase = await createClient();
  const session = await loadObserverSession(supabase, user.id, parsed.data.sessionId);
  if (!session) return { ok: false, error: 'permission_denied' };
  if (session.approved_at) return { ok: false, error: 'session_locked' };

  const duplicate = await findExistingEvidence(supabase, parsed.data.clientRequestId);
  if (duplicate) {
    if (duplicate.session_id !== session.id) return { ok: false, error: 'already_exists' };
    const { data } = await supabase.storage.from('evidence').createSignedUrl(duplicate.storage_path, 600);
    return { ok: true, data: { id: duplicate.id, signedUrl: data?.signedUrl ?? '', duplicate: true } };
  }

  const path = `${session.id}/${parsed.data.kind}/${crypto.randomUUID()}.${extension}`;
  const row: Database['public']['Tables']['evidence']['Insert'] & { client_request_id: string } = {
    session_id: session.id,
    student_id: parsed.data.studentId,
    kind: parsed.data.kind,
    no_improvement: parsed.data.noImprovement,
    suggested_changes: parsed.data.suggestedChanges,
    author_id: user.id,
    storage_path: path,
    client_request_id: parsed.data.clientRequestId,
  };
  const { data: metadata, error: metadataError } = await supabase.from('evidence').insert(row).select('id').maybeSingle();
  if (metadataError) {
    if (metadataError.code === '23505') {
      const raced = await findByClientRequestId(supabase, 'evidence', parsed.data.clientRequestId);
      if (raced && raced.session_id === session.id) return { ok: true, data: { id: raced.id, signedUrl: '', duplicate: true } };
      return { ok: false, error: 'already_exists' };
    }
    return { ok: false, error: metadataError.code === '42501' ? 'permission_denied' : 'upload_failed' };
  }
  if (!metadata) return { ok: false, error: 'upload_failed' };
  const { error: uploadError } = await supabase.storage.from('evidence').upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) {
    await supabase.from('evidence').delete().eq('id', metadata.id);
    return { ok: false, error: 'upload_failed' };
  }
  const { data: signed, error: signError } = await supabase.storage.from('evidence').createSignedUrl(path, 600);
  if (signError || !signed) return { ok: false, error: 'upload_failed' };
  revalidatePath(`/observer/sessions/${session.id}`);
  revalidatePath(`/teacher/sessions/${session.id}`);
  revalidatePath('/supervisor');
  return { ok: true, data: { id: metadata.id, signedUrl: signed.signedUrl, duplicate: false } };
}
