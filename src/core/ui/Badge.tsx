export type BadgeVariant = 'live' | 'coming_soon' | 'next_update';

export function Badge({
  variant,
  label,
  className = '',
}: {
  variant: BadgeVariant;
  label?: string;
  className?: string;
}) {
  const styles: Record<BadgeVariant, string> = {
    live: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    coming_soon: 'bg-slate-700/60 text-slate-300 border-slate-600/60',
    next_update: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  };

  const defaultLabels: Record<BadgeVariant, string> = {
    live: 'Live',
    coming_soon: 'Coming Soon',
    next_update: 'Coming Next Update',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${styles[variant]} ${className}`}
    >
      {variant === 'live' && (
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
      )}
      {label ?? defaultLabels[variant]}
    </span>
  );
}
