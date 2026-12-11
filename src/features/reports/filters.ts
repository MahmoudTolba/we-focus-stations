export type MeasurementFilter = 'all' | 'pre' | 'during' | 'post';
export type DashboardFilters = {
  classId: string | null;
  sessionId: string | null;
  from: string | null;
  to: string | null;
  measurement: MeasurementFilter;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function firstValue(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && raw.length > 0 ? raw : null;
}

function parseUuid(value: string | null): string | null {
  return value && uuidPattern.test(value) ? value : null;
}

function parseDate(value: string | null): string | null {
  if (!value || !datePattern.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : value;
}

export function parseDashboardFilters(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
): DashboardFilters {
  const get = (key: string) => (params instanceof URLSearchParams ? params.get(key) : firstValue(params[key]));
  let from = parseDate(get('from'));
  let to = parseDate(get('to'));
  if (from && to && from > to) [from, to] = [to, from];
  const measurementRaw = get('measurement');
  const measurement: MeasurementFilter = measurementRaw === 'pre' || measurementRaw === 'during' || measurementRaw === 'post'
    ? measurementRaw
    : 'all';
  return {
    classId: parseUuid(get('classId')),
    sessionId: parseUuid(get('sessionId')),
    from,
    to,
    measurement,
  };
}

export function filtersToSearchParams(filters: DashboardFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.classId) params.set('classId', filters.classId);
  if (filters.sessionId) params.set('sessionId', filters.sessionId);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.measurement !== 'all') params.set('measurement', filters.measurement);
  return params;
}

export function describeFilters(filters: DashboardFilters): string {
  const parts: string[] = [];
  if (filters.classId) parts.push(`class=${filters.classId}`);
  if (filters.sessionId) parts.push(`session=${filters.sessionId}`);
  if (filters.from) parts.push(`from=${filters.from}`);
  if (filters.to) parts.push(`to=${filters.to}`);
  parts.push(`measurement=${filters.measurement}`);
  return parts.join('; ');
}
