import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';

export default async function TeacherClassesPage({ searchParams }: { searchParams: Promise<{ classId?: string }> }) {
  await requireRole('teacher'); const { classId } = await searchParams; const supabase = await createClient(); const t = await getTranslations('classes');
  const [{ data: classes }, { data: students }] = await Promise.all([
    supabase.from('classes').select('id,name').order('name'),
    classId ? supabase.from('students').select('id,code,display_name').eq('class_id', classId).order('code') : Promise.resolve({ data: [], error: null }),
  ]);
  return <div className="space-y-5"><PageHeader title={t('assignedClasses')} /><div className="flex flex-wrap gap-2">{classes?.map((item) => <a className="min-h-12 content-center rounded-xl border bg-surface px-4" key={item.id} href={`/teacher/classes?classId=${item.id}`}>{item.name}</a>)}</div><Card><h2 className="mb-3 text-xl font-bold">{t('roster')}</h2>{students?.length ? <ul className="grid gap-2 sm:grid-cols-2">{students.map((student) => <li key={student.id}>{student.code} · {student.display_name}</li>)}</ul> : <p>{t('selectClass')}</p>}</Card></div>;
}
