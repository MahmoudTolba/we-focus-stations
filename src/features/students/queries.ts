import 'server-only';
import { createClient } from '@/lib/supabase/server';

export async function getManageableClasses() {
  const supabase = await createClient();
  return supabase.from('classes').select('id,name,academic_year').order('name');
}

export async function getClassRoster(classId: string) {
  const supabase = await createClient();
  return supabase.from('students').select('id,class_id,code,display_name').eq('class_id', classId).order('code');
}
