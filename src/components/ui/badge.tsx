import type { HTMLAttributes } from 'react';

export function Badge({ className = '', ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={`inline-flex min-h-8 items-center rounded-full bg-teal-50 ps-3 pe-3 py-1 text-sm font-semibold text-teal-900 ${className}`} {...props} />;
}
