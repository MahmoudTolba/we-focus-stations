import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { logError } from '@/lib/logging';
import { describeFilters, parseDashboardFilters } from '@/features/reports/filters';
import { getExportRows } from '@/features/reports/queries';
import { toCsv, toSheetRows } from '@/features/reports/export';
import { buildXlsx } from '@/features/reports/xlsx';
import { APP_VERSION, appName } from '@/config/app';

export const dynamic = 'force-dynamic';

// FR-28 exports. Authorisation is checked server-side before any data is
// streamed: supervisors get their assigned classes, teachers only their own
// sessions, admins all classes. Student codes only — no personal names.
async function handleExport(request: NextRequest): Promise<NextResponse> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', auth.user.id).maybeSingle();
  const role = profile?.role;
  if (role !== 'supervisor' && role !== 'teacher' && role !== 'admin') {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const filters = parseDashboardFilters(request.nextUrl.searchParams);
  const format = request.nextUrl.searchParams.get('format') === 'xlsx' ? 'xlsx' : 'csv';

  let classIds: string[] = [];
  if (role === 'admin') {
    const { data: classes } = await supabase.from('classes').select('id');
    classIds = (classes ?? []).map((c) => c.id);
  } else {
    const wantedRole = role === 'supervisor' ? 'supervisor' : 'teacher';
    const { data: assignments } = await supabase.from('class_assignments')
      .select('class_id').eq('profile_id', auth.user.id).eq('role', wantedRole);
    classIds = [...new Set((assignments ?? []).map((a) => a.class_id))];
  }
  if (filters.classId && !classIds.includes(filters.classId)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const rows = await getExportRows(filters, {
    classIds,
    teacherId: role === 'teacher' ? auth.user.id : null,
  });
  const meta = { generatedAt: new Date().toISOString(), filtersDescription: describeFilters(filters), appLine: `${appName('en')} v${APP_VERSION}` };
  if (format === 'xlsx') {
    const bytes = buildXlsx(toSheetRows(rows, meta));
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="we-focus-report.xlsx"',
        'Cache-Control': 'private, no-store',
      },
    });
  }
  return new NextResponse(toCsv(rows, meta), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="we-focus-report.csv"',
      'Cache-Control': 'private, no-store',
    },
  });
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    return await handleExport(request);
  } catch (error) {
    logError('exports', error);
    return NextResponse.json({ error: 'export_failed' }, { status: 500 });
  }
}
