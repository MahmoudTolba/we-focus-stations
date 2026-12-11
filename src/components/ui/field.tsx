import { useId, type ReactNode } from 'react';

/** Label + control + hint/error wrapper. Pass `error` to flag aria-invalid. */
export function Field({ label, hint, error, htmlFor, children, className = '' }: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  const autoId = useId();
  const controlId = htmlFor ?? autoId;
  return <div className={`space-y-1 ${className}`}>
    <label htmlFor={controlId} className="block font-semibold">{label}</label>
    {children}
    {error
      ? <p role="alert" className="text-sm font-semibold text-danger-700">{error}</p>
      : hint ? <p className="text-sm text-muted">{hint}</p> : null}
  </div>;
}
