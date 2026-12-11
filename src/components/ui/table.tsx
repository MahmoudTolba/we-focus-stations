import type { TableHTMLAttributes } from 'react';

export function Table({ className = '', ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return <div className="w-full overflow-x-auto rounded-xl border border-slate-200 bg-surface shadow-card">
    <table className={`w-full border-collapse text-start text-sm text-ink [&_tbody_tr]:border-t [&_tbody_tr]:border-slate-200 [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3 [&_th]:text-start [&_th]:font-semibold [&_thead]:bg-slate-50 dark:[&_thead]:bg-white/5 ${className}`} {...props} />
  </div>;
}
