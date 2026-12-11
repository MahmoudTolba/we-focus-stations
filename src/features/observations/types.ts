import type { Database } from '@/types/database';
import type { ObservationValue } from './schemas';

export type { ObservationValue };
export type ObservationSlot = Database['public']['Tables']['observation_slots']['Row'];
export type ObservationRow = Database['public']['Tables']['observations']['Row'];
export type ObservationStudent = { id: string; code: string; display_name: string };
