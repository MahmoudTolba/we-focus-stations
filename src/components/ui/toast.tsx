'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';

type ToastType = 'success' | 'error';
type ToastApi = { showToast: (type: ToastType, message?: string) => void };
const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('common');
  const [toast, setToast] = useState<{ type: ToastType; message: string } | null>(null);
  const showToast = useCallback((type: ToastType, message?: string) => {
    setToast({ type, message: message ?? t(type === 'success' ? 'saveSuccess' : 'saveFailure') });
    window.setTimeout(() => setToast(null), 4000);
  }, [t]);
  const value = useMemo(() => ({ showToast }), [showToast]);
  return <ToastContext.Provider value={value}>
    {children}
    <div className="fixed bottom-4 end-4 z-[60]" aria-live="polite" aria-atomic="true">
      {toast && <div role={toast.type === 'error' ? 'alert' : 'status'} className={`flex items-center gap-2 rounded-xl px-5 py-4 text-base font-semibold text-white shadow-pop ${toast.type === 'success' ? 'bg-success-700' : 'bg-danger-600'}`}><span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-white/20 font-bold">{toast.type === 'success' ? '✓' : '!'}</span>{toast.message}</div>}
    </div>
  </ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider.');
  return context;
}
