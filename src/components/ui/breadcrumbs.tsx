import { Fragment } from 'react';
import { Link } from '@/i18n/navigation';
import { buildBreadcrumbs, type BreadcrumbItem } from './breadcrumbs-logic';

export { buildBreadcrumbs };
export type { BreadcrumbItem };

export function Breadcrumbs({ items, ariaLabel = 'Breadcrumb' }: { items: BreadcrumbItem[]; ariaLabel?: string }) {
  const crumbs = buildBreadcrumbs(items);
  if (!crumbs.length) return null;
  return <nav aria-label={ariaLabel} className="text-sm text-slate-600">
    <ol className="flex flex-wrap items-center gap-1.5">
      {crumbs.map((crumb, index) => (
        <Fragment key={`${crumb.label}-${index}`}>
          {index > 0 && <li aria-hidden="true" className="text-slate-400">/</li>}
          <li>
            {crumb.current || !crumb.href
              ? <span aria-current="page" className="font-semibold text-slate-900">{crumb.label}</span>
              : <Link href={crumb.href} className="inline-flex min-h-8 items-center underline-offset-4 hover:underline">{crumb.label}</Link>}
          </li>
        </Fragment>
      ))}
    </ol>
  </nav>;
}
