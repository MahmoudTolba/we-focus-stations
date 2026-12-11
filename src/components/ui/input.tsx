import { forwardRef, type InputHTMLAttributes } from 'react';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} className={`min-h-12 w-full rounded-xl border border-slate-300 bg-surface ps-4 pe-4 py-3 text-base text-ink outline-none placeholder:text-slate-500 focus:border-brand-800 focus:ring-2 focus:ring-brand-800/20 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger-600 aria-[invalid=true]:ring-danger-600/20 ${className}`} {...props} />;
});
