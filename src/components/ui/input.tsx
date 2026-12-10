import { forwardRef, type InputHTMLAttributes } from 'react';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} className={`min-h-12 w-full rounded-xl border border-slate-300 bg-white ps-4 pe-4 py-3 text-base outline-none placeholder:text-slate-500 focus:border-teal-800 focus:ring-2 focus:ring-teal-800/20 ${className}`} {...props} />;
});
