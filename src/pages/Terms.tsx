import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { HubLayout } from '@/core/HubLayout';
import { HUB_NAME } from '@/core/config';
import { soundManager } from '@/core/sound';

export function Terms() {
  return (
    <HubLayout showFooter={true} showAdSlot={true}>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Link
          to="/"
          onClick={() => soundManager.playClick()}
          className="mb-5 inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#131C31] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-600 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Hub
        </Link>

        <article className="rounded-3xl border border-slate-800 bg-[#131C31] p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Terms of Service</h1>
            <p className="mt-1 text-xs text-slate-400">Last updated: Phase 1 Static Release</p>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            Welcome to {HUB_NAME}. By accessing and playing games on this site, you agree to use
            the platform for personal, casual entertainment in accordance with applicable laws.
          </p>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-amber-300">No Real-Money Wagering</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              All games, match scores, and statistics on {HUB_NAME} are strictly for fun and have
              no monetary value.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-amber-300">Availability</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {HUB_NAME} is provided &ldquo;as is&rdquo; without warranties of any kind. We may
              add new games, refine rules, or introduce optional features in future updates.
            </p>
          </section>
        </article>
      </div>
    </HubLayout>
  );
}
