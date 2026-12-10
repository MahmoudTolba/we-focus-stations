'use client';

import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { Button, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { createStudentAction, importStudentsAction } from '../actions';
import { parseStudentCsv, studentSchema, type StudentImportError, type StudentImportRow } from '../schemas';

type ClassOption = { id: string; name: string };
export function StudentForms({ classes, selectedClassId }: { classes: ClassOption[]; selectedClassId: string }) {
  const t = useTranslations('classes'); const { showToast } = useToast(); const router = useRouter(); const pathname = usePathname(); const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false); const [rows, setRows] = useState<StudentImportRow[]>([]); const [errors, setErrors] = useState<StudentImportError[]>([]);
  const [activeClassId, setActiveClassId] = useState(selectedClassId);
  const form = useForm({ resolver: zodResolver(studentSchema), defaultValues: { classId: selectedClassId, code: '', displayName: '' } });
  function selectClass(classId: string) {
    setActiveClassId(classId);
    form.setValue('classId', classId);
    router.replace(`${pathname}?classId=${encodeURIComponent(classId)}` as never, { scroll: false });
  }
  const manual = form.handleSubmit(async (values) => {
    setPending(true); const result = await createStudentAction(values); setPending(false);
    if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
    showToast('success', t('saved')); form.reset({ classId: values.classId, code: '', displayName: '' }); selectClass(values.classId); router.refresh();
  });
  function readFile(file?: File) {
    if (!file) return;
    const reader = new FileReader(); reader.onload = () => { const parsed = parseStudentCsv(String(reader.result ?? '')); setRows(parsed.rows); setErrors(parsed.errors); };
    reader.readAsText(file);
  }
  async function confirmImport() {
    if (errors.length || rows.length === 0 || !activeClassId) return;
    setPending(true); const result = await importStudentsAction({ classId: activeClassId, students: rows }); setPending(false);
    if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
    showToast('success', t('imported', { count: result.data.inserted })); setRows([]); setErrors([]); if (inputRef.current) inputRef.current.value = ''; selectClass(activeClassId); router.refresh();
  }
  return <div className="space-y-6">
    <form className="grid gap-3 md:grid-cols-4" onSubmit={manual}><label className="space-y-1"><span>{t('class')}</span><Select value={activeClassId} onChange={(event) => selectClass(event.target.value)}>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></label><label className="space-y-1"><span>{t('studentCode')}</span><Input placeholder="ST01" {...form.register('code')} /></label><label className="space-y-1"><span>{t('studentName')}</span><Input {...form.register('displayName')} /></label><div className="self-end"><Button disabled={pending}>{t('addStudent')}</Button></div></form>
    <section className="space-y-3 border-t border-slate-200 pt-5"><h3 className="text-lg font-bold">{t('csvTitle')}</h3><p>{t('csvFormat')}</p><div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1"><span>{t('class')}</span><Select value={activeClassId} onChange={(event) => selectClass(event.target.value)}>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></label><label className="space-y-1"><span>{t('chooseFile')}</span><Input ref={inputRef} type="file" accept=".csv,text/csv" onChange={(e) => readFile(e.target.files?.[0])} /></label></div>
      {rows.length > 0 && <><h4 className="font-semibold">{t('preview')} · {rows.length}</h4><div className="overflow-x-auto"><table className="w-full text-start"><thead><tr><th>{t('studentCode')}</th><th>{t('studentName')}</th></tr></thead><tbody>{rows.map((row) => <tr key={row.code}><td>{row.code}</td><td>{row.displayName}</td></tr>)}</tbody></table></div></>}
      {errors.length > 0 && <ul className="list-inside list-disc text-red-800" role="alert">{errors.map((error, index) => <li key={`${error.row}-${error.field}-${index}`}>{t('rowError', { row: error.row, field: error.field })}</li>)}</ul>}
      <Button type="button" disabled={pending || !rows.length || !!errors.length} onClick={confirmImport}>{t('confirmImport')}</Button>
    </section>
  </div>;
}
