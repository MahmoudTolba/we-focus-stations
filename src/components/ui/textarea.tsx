import { forwardRef, type TextareaHTMLAttributes } from 'react';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className = '', ...props }, ref) {
  return <textarea ref={ref} className={`min-h-24 w-full rounded-xl border border-slate-300 bg-surface p-3 text-base text-ink outline-none placeholder:text-slate-500 focus:border-brand-800 focus:ring-2 focus:ring-brand-800/20 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger-600 aria-[invalid=true]:ring-danger-600/20 ${className}`} {...props} />;
});
