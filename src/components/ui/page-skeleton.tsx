export function PageSkeleton({ dark = false }: { dark?: boolean }) {
  const block = dark ? 'bg-white/10' : 'bg-surface-muted';
  return <div aria-hidden="true" className="space-y-4">
    <div className={`h-9 w-1/3 rounded-xl ${block} animate-pulse`} />
    <div className={`h-40 rounded-2xl ${block} animate-pulse`} />
    <div className="grid gap-4 sm:grid-cols-2">
      <div className={`h-32 rounded-2xl ${block} animate-pulse`} />
      <div className={`h-32 rounded-2xl ${block} animate-pulse`} />
    </div>
    <div className={`h-24 rounded-2xl ${block} animate-pulse`} />
  </div>;
}
