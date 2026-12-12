import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import { PaperPrintButton } from '@/features/lessons/components/paper-print-button';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { appName, schoolName } from '@/config/app';
import { Logo } from '@/components/brand/logo';
import { getLocale } from 'next-intl/server';

// Printable paper fallback (FR-18/FR-19, NFR-04): used when the network or
// devices are unavailable. Paper data is transcribed later — attendance and
// completion/scores via the quick-entry grid, observations via the observer
// card in "paper" source mode (source = paper).
export default async function PaperFormsPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const user = await requireRole('teacher', 'observer', 'admin');
  const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) notFound();
  const supabase = await createClient();
  const { data: session } = await supabase.from('sessions')
    .select('id,class_id,teacher_id,lesson_title,session_date').eq('id', sessionId).maybeSingle();
  if (!session) notFound();
  if (user.role === 'teacher' && session.teacher_id !== user.id) notFound();
  if (user.role === 'observer') {
    const { data: assignment } = await supabase.from('class_assignments')
      .select('profile_id').eq('profile_id', user.id).eq('class_id', session.class_id).eq('role', 'observer').maybeSingle();
    if (!assignment) notFound();
  }
  const [{ data: roster }, { data: slots }] = await Promise.all([
    supabase.from('students').select('id,code,display_name').eq('class_id', session.class_id).order('code'),
    supabase.from('observation_slots').select('id,slot_time').eq('session_id', sessionId).order('slot_time'),
  ]);
  const t = await getTranslations('planning');
  const ot = await getTranslations('observations');
  const ct = await getTranslations('common');
  const locale = await getLocale();
  const students = roster ?? [];
  const cell = 'border border-line px-2 py-2 text-center';
  return <main className="space-y-6 bg-surface text-black">
    <div className="print:hidden"><Breadcrumbs ariaLabel={ct('breadcrumb')} items={[{ label: t('sessions'), href: '/teacher/sessions' }, { label: session.lesson_title, href: `/teacher/sessions/${sessionId}` }, { label: t('paperFormsTitle') }]} /></div>
    <p className="flex items-center gap-2 font-bold"><Logo locale={locale} size={36} variant="mark" decorative />{appName(locale)} · {schoolName(locale)}</p>
    <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
      <div>
        <h1 className="text-2xl font-bold">{t('paperFormsTitle')}</h1>
        <p className="text-muted">{session.lesson_title} · {session.session_date}</p>
      </div>
      <div className="flex gap-2">
        <PaperPrintButton />
        <Link className="min-h-12 content-center underline" href={`/teacher/sessions/${sessionId}`}>{t('backToSession')}</Link>
      </div>
    </div>

    <Card className="space-y-3 print:border-black print:shadow-none">
      <h2 className="text-xl font-bold">{t('attendanceSheet')} — {session.lesson_title} ({session.session_date})</h2>
      <table className="w-full border-collapse text-start">
        <thead><tr>
          <th className={cell}>{t('studentCode')}</th>
          <th className={cell}>{t('studentName')}</th>
          <th className={cell}>{t('present')} ☐</th>
          <th className={cell}>{t('absent')} ☐</th>
          <th className={cell}>{t('notes')}</th>
        </tr></thead>
        <tbody>
          {students.map((student) => <tr key={student.id}>
            <td className={cell}>{student.code}</td>
            <td className={cell}>{student.display_name}</td>
            <td className={cell}>☐</td>
            <td className={cell}>☐</td>
            <td className={cell}>&nbsp;</td>
          </tr>)}
        </tbody>
      </table>
      <p className="text-sm">{t('signatureLine')}</p>
    </Card>

    <Card className="space-y-3 print:border-black print:shadow-none">
      <h2 className="text-xl font-bold">{ot('sheetTitle')} — {session.lesson_title} ({session.session_date})</h2>
      <p className="text-sm">{ot('sheetHint')}</p>
      <table className="w-full border-collapse text-start">
        <thead><tr>
          <th className={cell}>{t('studentCode')}</th>
          <th className={cell}>{t('studentName')}</th>
          {(slots ?? []).map((slot) => <th key={slot.id} className={cell}><span dir="ltr">{slot.slot_time.slice(0, 5)}</span></th>)}
        </tr></thead>
        <tbody>
          {students.map((student) => <tr key={student.id}>
            <td className={cell}>{student.code}</td>
            <td className={cell}>{student.display_name}</td>
            {(slots ?? []).map((slot) => <td key={slot.id} className={cell}>&nbsp;</td>)}
          </tr>)}
        </tbody>
      </table>
      <p className="text-sm">{ot('legend')}</p>
    </Card>
  </main>;
}
