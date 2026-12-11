import { describe, expect, it } from 'vitest';
import { buildBreadcrumbs } from './breadcrumbs-logic';

describe('breadcrumb building', () => {
  it('marks the last item current and strips its link', () => {
    const crumbs = buildBreadcrumbs([
      { label: 'Sessions', href: '/teacher/sessions' },
      { label: 'States of matter', href: '/teacher/sessions/abc' },
      { label: 'Run' },
    ]);
    expect(crumbs).toEqual([
      { label: 'Sessions', href: '/teacher/sessions', current: false },
      { label: 'States of matter', href: '/teacher/sessions/abc', current: false },
      { label: 'Run', href: undefined, current: true },
    ]);
  });

  it('drops empty labels and handles single or empty input', () => {
    expect(buildBreadcrumbs([])).toEqual([]);
    expect(buildBreadcrumbs([{ label: '  ' }, { label: 'Home', href: '/teacher' }]))
      .toEqual([{ label: 'Home', href: undefined, current: true }]);
  });
});
