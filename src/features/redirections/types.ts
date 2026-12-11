import type { Database } from '@/types/database';

export type RedirectionItem = {
  id: string;
  at_time: string;
  student_id: string | null;
  student_code: string | null;
  is_group: boolean;
  station: Database['public']['Enums']['station_code'] | null;
  reason: string;
  excluded_type: Database['public']['Enums']['redirection_excluded_type'] | null;
  in_window: boolean | null;
  created_at: string;
};
