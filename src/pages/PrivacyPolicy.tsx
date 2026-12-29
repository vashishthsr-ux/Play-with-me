import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { HubLayout } from '@/core/HubLayout';
import { HUB_NAME } from '@/core/config';
import { soundManager } from '@/core/sound';

export function PrivacyPolicy() {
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
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Privacy Policy</h1>
            <p className="mt-1 text-xs text-slate-400">Last updated: Phase 1 Static Release</p>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            {HUB_NAME} currently operates as a 100% client-side browser application. We do not
            require account registration, and we do not transmit your gameplay state or guest
            profile to a backend database.
          </p>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-amber-300">Local Device Storage</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Your chosen guest nickname, avatar selection, and sound mute toggle are stored
              exclusively inside your browser&apos;s <code className="text-amber-200">localStorage</code>{' '}
              so your preferences persist between visits. Clearing your browser site data resets
              these preferences immediately.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-amber-300">Future Updates</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              When optional online multiplayer rooms or ad partners are introduced in future
              releases, this policy will be updated clearly before those features become active.
            </p>
          </section>
        </article>
      </div>
    </HubLayout>
  );
}
