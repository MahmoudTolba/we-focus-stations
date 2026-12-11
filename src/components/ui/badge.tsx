import type { HTMLAttributes } from 'react';

export type BadgeTone = 'default' | 'success' | 'warning' | 'danger' | 'neutral';

const tones: Record<BadgeTone, string> = {
  default: 'bg-brand-50 text-brand-900',
  success: 'bg-success-50 text-success-700',
  warning: 'bg-warning-50 text-warning-700',
  danger: 'bg-danger-50 text-danger-700',
  neutral: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200',
};

export function Badge({ className = '', tone = 'default', ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return <span className={`inline-flex min-h-8 items-center rounded-full px-3 py-1 text-sm font-semibold ${tones[tone]} ${className}`} {...props} />;
}

/** Session status → badge tone (draft neutral, ready brand, running warning, finished success). */
export function sessionStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'ready': return 'default';
    case 'running': return 'warning';
    case 'finished': return 'success';
    default: return 'neutral';
  }
}
