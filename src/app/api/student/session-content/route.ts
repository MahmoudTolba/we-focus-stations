import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { logError } from '@/lib/logging';
import { getCurrentStudentActivityContent } from '@/features/activities/queries';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const sessionId = z.uuid().safeParse(request.nextUrl.searchParams.get('sessionId'));
  if (!sessionId.success) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
  try {
    await requireRole('student');
    const content = await getCurrentStudentActivityContent(sessionId.data);
    return NextResponse.json(content, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    logError('student-session-content', error);
    return NextResponse.json({ error: 'not_available' }, { status: 401 });
  }
}
