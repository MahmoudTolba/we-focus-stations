import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { getClassRoster, getManageableClasses } from '@/features/students/queries';
import { StudentForms } from '@/features/students/components/student-forms';
import { Card } from '@/components/ui/card';
import { StudentEditForm } from '@/features/students/components/management-forms';

export default async function AdminStudentsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ classId?: string }> }) {
  await requireRole('admin'); const [{ locale }, { classId }] = await Promise.all([params, searchParams]); const t = await getTranslations('classes');
  const { data: classRows } = await getManageableClasses();
  const classes = (classRows ?? []).map(({ id, name }) => ({ id, name }));
  const selectedClassId = classId && classes.some((item) => item.id === classId) ? classId : classes[0]?.id ?? '';
  if (selectedClassId && classId !== selectedClassId) redirect(`/${locale}/admin/students?classId=${encodeURIComponent(selectedClassId)}`);
  const { data: students } = selectedClassId ? await getClassRoster(selectedClassId) : await Promise.resolve({ data: [], error: null });
  return <div className="space-y-5"><h1 className="text-3xl font-bold">{t('students')}</h1><Card><StudentForms key={selectedClassId} classes={classes} selectedClassId={selectedClassId} /></Card>{selectedClassId && <Card><h2 className="mb-3 text-xl font-bold">{t('roster')}</h2>{students?.length ? <ul className="space-y-3">{students.map((student) => <li key={student.id}><StudentEditForm item={student} /></li>)}</ul> : <p>{t('emptyStudents')}</p>}</Card>}</div>;
}
