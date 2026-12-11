import { forwardRef, type SelectHTMLAttributes } from 'react';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className = '', children, ...props }, ref) {
  return <select ref={ref} className={`min-h-12 w-full rounded-xl border border-slate-300 bg-surface px-4 py-3 text-base text-ink outline-none focus:border-brand-800 focus:ring-2 focus:ring-brand-800/20 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger-600 aria-[invalid=true]:ring-danger-600/20 ${className}`} {...props}>{children}</select>;
});
