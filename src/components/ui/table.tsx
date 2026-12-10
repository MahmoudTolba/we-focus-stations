import type { TableHTMLAttributes } from 'react';

export function Table({ className = '', ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return <div className="w-full overflow-x-auto rounded-xl border border-slate-200"><table className={`w-full border-collapse text-start text-sm ${className}`} {...props} /></div>;
}
