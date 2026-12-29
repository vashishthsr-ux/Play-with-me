export function AdBannerSlot() {
  return (
    <div
      data-ad-slot="bottom-banner"
      aria-label="Sponsor slot"
      className="h-[50px] w-full shrink-0 border-t border-slate-800/80 bg-[#080D18] flex items-center justify-center px-3"
    >
      <div className="h-[36px] w-full max-w-[320px] rounded-md border border-dashed border-slate-800/90 bg-slate-900/40 flex items-center justify-center text-[11px] font-medium tracking-wide text-slate-600 select-none">
        AD SLOT · 320×50
      </div>
    </div>
  );
}
