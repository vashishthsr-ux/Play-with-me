import { Link } from 'react-router-dom';
import { ArrowLeft, Play } from 'lucide-react';
import { HubLayout } from '@/core/HubLayout';
import { soundManager } from '@/core/sound';

export function HowToPlayLudo() {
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

        <article className="rounded-3xl border border-slate-800 bg-[#131C31] p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              How to Play Ludo
            </h1>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Race your colored tokens clockwise around the 52-tile outer track, turn into your
              private 5-tile Home Column, and enter the central Home triangle before your
              opponents.
            </p>
          </div>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-amber-300">Core Rules</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              You must roll a <strong className="text-white">6</strong> to move a token out of
              your corner Home Yard onto your colored starting tile. Whenever you roll a 6,
              capture an opponent token, or bring a token into the center Home triangle, you earn
              one <strong className="text-white">Bonus Roll</strong>.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              Beware the <strong className="text-white">Three Consecutive 6s Rule</strong>:
              rolling a third 6 in a row immediately forfeits that third roll and ends your turn
              without moving a token (any moves completed on your first two 6s remain on the
              board).
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-amber-300">Safe Squares &amp; Capturing</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Landing on a non-safe tile occupied by an opponent sends their token back to their
              Home Yard and awards you a bonus roll. There are{' '}
              <strong className="text-white">8 Safe Squares</strong> on the outer track—the 4
              colored starting squares and 4 gold star tiles—where tokens of any color can rest
              together safely without being captured.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              Entering the central Home triangle requires an{' '}
              <strong className="text-white">exact dice roll</strong>; rolls that overshoot Home
              are not legal for that token.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-amber-300">Classic vs. Quick 5-Minute Mode</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              In <strong className="text-white">Classic Mode</strong>, each player commands 4
              tokens and the first player to get all 4 tokens Home wins. In{' '}
              <strong className="text-white">Quick 5-Minute Mode</strong>, each player uses 2
              tokens against a 5:00 countdown clock, earning <strong className="text-white">+1</strong>{' '}
              point per tile moved, <strong className="text-white">+20</strong> per capture, and{' '}
              <strong className="text-white">+50</strong> per token reaching Home. Getting both
              tokens Home wins immediately; if time runs out, the highest score wins (ties broken
              by most tokens Home, then most captures, or declared a Draw if still equal).
            </p>
          </section>

          <div className="pt-2">
            <Link
              to="/games/ludo"
              onClick={() => soundManager.playClick()}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition-colors"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              Open Ludo Mode Selector
            </Link>
          </div>
        </article>
      </div>
    </HubLayout>
  );
}
