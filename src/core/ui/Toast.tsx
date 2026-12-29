export function Toast({
  message,
  tone = 'info',
}: {
  message: string | null;
  tone?: 'info' | 'warning' | 'success';
}) {
  if (!message) return null;

  const toneClasses = {
    info: 'bg-slate-900/95 border-slate-600/80 text-slate-100',
    warning: 'bg-amber-950/95 border-amber-500/60 text-amber-100',
    success: 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100',
  }[tone];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-toast-in pointer-events-none fixed left-1/2 top-14 z-50 -translate-x-1/2 rounded-full border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur-md ${toneClasses}`}
    >
      {message}
    </div>
  );
}
