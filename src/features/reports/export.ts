export type ExportStudentInput = {
  code: string;
  present: boolean;
  attendanceRecorded: boolean;
  completed: boolean;
  score: number | null;
  validObservations: number;
  onTaskObservations: number;
  countedAlerts: number;
};

export type SessionExportInput = {
  sessionDate: string;
  sessionTitle: string;
  measurementType: string;
  students: ExportStudentInput[];
};

export type ExportRow = {
  session_date: string;
  session_title: string;
  measurement_type: string;
  student_code: string;
  attendance: string;
  completed: string;
  score: number | null;
  valid_observations: number;
  on_task_observations: number;
  counted_alerts: number;
};

export const EXPORT_HEADERS = [
  'session_date', 'session_title', 'measurement_type', 'student_code', 'attendance',
  'completed', 'score', 'valid_observations', 'on_task_observations', 'counted_alerts',
] as const;

export function buildExportRows(sessions: SessionExportInput[]): ExportRow[] {
  const rows: ExportRow[] = [];
  for (const session of sessions) {
    for (const student of session.students) {
      rows.push({
        session_date: session.sessionDate,
        session_title: session.sessionTitle,
        measurement_type: session.measurementType,
        student_code: student.code,
        attendance: !student.attendanceRecorded ? '' : student.present ? 'present' : 'absent',
        completed: student.present ? (student.completed ? 'yes' : 'no') : '',
        // No score stays empty — never a synthetic zero (FR-17/FR-21).
        score: student.present ? student.score : null,
        valid_observations: student.validObservations,
        on_task_observations: student.onTaskObservations,
        counted_alerts: student.countedAlerts,
      });
    }
  }
  return rows;
}

// Neutralise spreadsheet formula injection: cells starting with =, +, -, @
// (optionally after whitespace) are prefixed with an apostrophe.
export function neutraliseCell(value: string): string {
  return /^[=+\-@]/.test(value.replace(/^[\t\r ]+/, '')) ? `'${value}` : value;
}

function escapeCsvField(value: string | number | null): string {
  const text = value == null ? '' : neutraliseCell(String(value));
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: ExportRow[], meta: { generatedAt: string; filtersDescription: string; appLine?: string }): string {
  const lines = [
    ...(meta.appLine ? [`# app: ${meta.appLine}`] : []),
    `# generated_at: ${meta.generatedAt}`,
    `# filters: ${meta.filtersDescription}`,
    EXPORT_HEADERS.join(','),
    ...rows.map((row) => [
      row.session_date, row.session_title, row.measurement_type, row.student_code, row.attendance,
      row.completed, row.score, row.valid_observations, row.on_task_observations, row.counted_alerts,
    ].map(escapeCsvField).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export type SheetCell = string | number;
export function toSheetRows(rows: ExportRow[], meta: { generatedAt: string; filtersDescription: string; appLine?: string }): SheetCell[][] {
  const metaRows: SheetCell[][] = [
    ...(meta.appLine ? [['app', meta.appLine] as SheetCell[]] : []),
    ['generated_at', meta.generatedAt],
    ['filters', meta.filtersDescription],
    [],
    [...EXPORT_HEADERS],
  ];
  const data = rows.map((row): SheetCell[] => [
    neutraliseCell(row.session_date),
    neutraliseCell(row.session_title),
    neutraliseCell(row.measurement_type),
    neutraliseCell(row.student_code),
    neutraliseCell(row.attendance),
    neutraliseCell(row.completed),
    row.score ?? '',
    row.valid_observations,
    row.on_task_observations,
    row.counted_alerts,
  ]);
  return [...metaRows, ...data];
}
