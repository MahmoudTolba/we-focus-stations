import type { Database } from '@/types/database';

export type EvidenceItem = {
  id: string;
  kind: Database['public']['Enums']['evidence_kind'];
  student_id: string | null;
  student_code: string | null;
  no_improvement: boolean;
  suggested_changes: string | null;
  signed_url: string;
  created_at: string;
};
