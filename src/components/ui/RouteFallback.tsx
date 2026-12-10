export function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center py-20" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3">
        <span className="relative flex h-12 w-12 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-brand-gold/30" />
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-brand-red/20 border-t-brand-red motion-safe:animate-spin" />
        </span>
        <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">Loading</span>
      </div>
    </div>
  );
}
