import type { Database } from '@/types/database';

export type QualitativeNoteItem = {
  id: string;
  axis: Database['public']['Enums']['qualitative_axis'];
  student_id: string | null;
  student_code: string | null;
  station: Database['public']['Enums']['station_code'] | null;
  observed: string;
  interpretation: string;
  created_at: string;
};
