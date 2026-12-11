import type { HTMLAttributes } from 'react';

export function Card({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={`rounded-2xl border border-slate-200 bg-surface p-6 text-ink shadow-card ${className}`} {...props} />;
}
