import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { EvidenceItem } from './types';

type EvidenceRow = {
  id: string;
  kind: EvidenceItem['kind'];
  student_id: string | null;
  no_improvement: boolean;
  suggested_changes: string | null;
  storage_path: string;
  created_at: string;
};

async function withCodesAndUrls(rows: EvidenceRow[]): Promise<EvidenceItem[]> {
  const supabase = await createClient();
  const ids = [...new Set(rows.map((row) => row.student_id).filter((id): id is string => id != null))];
  const { data: students } = ids.length
    ? await supabase.from('students').select('id,code').in('id', ids)
    : { data: [] };
  const codeById = new Map((students ?? []).map((student) => [student.id, student.code]));
  return Promise.all(rows.map(async (row) => {
    const { data } = await supabase.storage.from('evidence').createSignedUrl(row.storage_path, 600);
    return {
      id: row.id, kind: row.kind, student_id: row.student_id,
      student_code: row.student_id ? codeById.get(row.student_id) ?? null : null,
      no_improvement: row.no_improvement, suggested_changes: row.suggested_changes,
      signed_url: data?.signedUrl ?? '', created_at: row.created_at,
    };
  }));
}

const columns = 'id,kind,student_id,no_improvement,suggested_changes,storage_path,created_at';

export async function getSessionEvidence(sessionId: string): Promise<EvidenceItem[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('evidence').select(columns).eq('session_id', sessionId)
    .order('created_at', { ascending: false }).limit(100);
  return withCodesAndUrls((data ?? []) as EvidenceRow[]);
}

export async function getRecentEvidence(limit = 20): Promise<EvidenceItem[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('evidence').select(columns)
    .order('created_at', { ascending: false }).limit(limit);
  return withCodesAndUrls((data ?? []) as EvidenceRow[]);
}
