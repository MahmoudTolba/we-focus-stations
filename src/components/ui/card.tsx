import type { HTMLAttributes } from 'react';

export function Card({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={`rounded-2xl border border-slate-200 bg-white ps-6 pe-6 pt-6 pb-6 shadow-sm ${className}`} {...props} />;
}
