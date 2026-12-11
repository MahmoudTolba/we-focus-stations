import type { ButtonHTMLAttributes } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
};

const variants = {
  primary: 'bg-brand-800 text-white hover:bg-brand-900',
  secondary: 'border border-slate-300 bg-surface text-ink hover:bg-slate-50 dark:hover:bg-white/10',
  ghost: 'text-brand-900 hover:bg-brand-50 dark:text-brand-100',
  danger: 'bg-danger-600 text-white hover:bg-danger-700',
};

const sizes = {
  sm: 'min-h-10 px-3 py-2 text-sm',
  md: 'min-h-12 px-5 py-3 text-base',
  lg: 'min-h-14 px-6 py-3 text-lg',
};

export function Button({ className = '', variant = 'primary', size = 'md', ...props }: ButtonProps) {
  return <button className={`inline-flex items-center justify-center rounded-xl font-semibold shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`} {...props} />;
}
