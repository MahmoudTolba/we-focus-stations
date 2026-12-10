'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { classSchema, studentImportSchema, studentSchema } from './schemas';

type Result<T> = { ok: true; data: T } | { ok: false; error: 'invalid_input' | 'permission_denied' | 'save_failed' | 'duplicate_code' };

export async function createClassAction(input: unknown): Promise<Result<{ id: string }>> {
  const parsed = classSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  await requireRole('admin');
  const supabase = await createClient();
  const { data, error } = await supabase.from('classes').insert({ name: parsed.data.name, academic_year: parsed.data.academicYear || null }).select('id').single();
  if (error || !data) return { ok: false, error: 'save_failed' };
  revalidatePath('/admin/classes');
  return { ok: true, data: { id: data.id } };
}

export async function updateClassAction(input: unknown): Promise<Result<null>> {
  const parsed = classSchema.extend({ id: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  await requireRole('admin');
  const supabase = await createClient();
  const { error } = await supabase.from('classes').update({ name: parsed.data.name, academic_year: parsed.data.academicYear || null }).eq('id', parsed.data.id);
  if (error) return { ok: false, error: 'save_failed' };
  revalidatePath('/admin/classes');
  return { ok: true, data: null };
}

export async function deleteClassAction(input: unknown): Promise<Result<null>> {
  const parsed = z.object({ id: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  await requireRole('admin');
  const supabase = await createClient();
  const { error } = await supabase.from('classes').delete().eq('id', parsed.data.id);
  if (error) return { ok: false, error: 'save_failed' };
  revalidatePath('/admin/classes');
  return { ok: true, data: null };
}

export async function createStudentAction(input: unknown): Promise<Result<{ id: string }>> {
  const parsed = studentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  await requireRole('admin');
  const supabase = await createClient();
  const { data, error } = await supabase.from('students').insert({ class_id: parsed.data.classId, code: parsed.data.code, display_name: parsed.data.displayName }).select('id').single();
  if (error || !data) return { ok: false, error: error?.code === '23505' ? 'duplicate_code' : 'save_failed' };
  revalidatePath('/admin/students');
  return { ok: true, data: { id: data.id } };
}

export async function updateStudentAction(input: unknown): Promise<Result<null>> {
  const parsed = z.object({ id: z.uuid() }).and(studentSchema).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  await requireRole('admin');
  const supabase = await createClient();
  const { error } = await supabase.from('students').update({ class_id: parsed.data.classId, code: parsed.data.code, display_name: parsed.data.displayName }).eq('id', parsed.data.id);
  if (error) return { ok: false, error: error.code === '23505' ? 'duplicate_code' : 'save_failed' };
  revalidatePath('/admin/students');
  return { ok: true, data: null };
}

export async function deleteStudentAction(input: unknown): Promise<Result<null>> {
  const parsed = z.object({ id: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  await requireRole('admin');
  const supabase = await createClient();
  const { error } = await supabase.from('students').delete().eq('id', parsed.data.id);
  if (error) return { ok: false, error: 'save_failed' };
  revalidatePath('/admin/students');
  return { ok: true, data: null };
}

export async function importStudentsAction(input: unknown): Promise<Result<{ inserted: number }>> {
  const parsed = studentImportSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  await requireRole('admin');
  const codes = parsed.data.students.map(({ code }) => code);
  if (new Set(codes).size !== codes.length) return { ok: false, error: 'duplicate_code' };
  const supabase = await createClient();
  const { error } = await supabase.from('students').insert(parsed.data.students.map(({ code, displayName }) => ({ class_id: parsed.data.classId, code, display_name: displayName })));
  if (error) return { ok: false, error: error.code === '23505' ? 'duplicate_code' : 'save_failed' };
  revalidatePath('/admin/students');
  revalidatePath('/teacher/classes');
  return { ok: true, data: { inserted: parsed.data.students.length } };
}
