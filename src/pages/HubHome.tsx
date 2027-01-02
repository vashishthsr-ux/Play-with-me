import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Sparkles, Users } from 'lucide-react';
import { HubLayout } from '@/core/HubLayout';
import { HUB_NAME } from '@/core/config';
import { soundManager } from '@/core/sound';
import { Badge } from '@/core/ui/Badge';
import { GAME_REGISTRY, type GameIconKey } from '@/games/registry';

function GameThumbnail({ icon }: { icon: GameIconKey }) {
  if (icon === 'ludo') {
    return (
      <svg viewBox="0 0 240 140" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="ludoBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>
        <rect width="240" height="140" fill="url(#ludoBg)" />
        {/* Miniature Ludo Board */}
        <g transform="translate(65, 15)">
          <rect x="0" y="0" width="110" height="110" rx="14" fill="#F8FAFC" stroke="#334155" strokeWidth="3" />
          <rect x="6" y="6" width="42" height="42" rx="8" fill="#EF4444" />
          <rect x="62" y="6" width="42" height="42" rx="8" fill="#22C55E" />
          <rect x="6" y="62" width="42" height="42" rx="8" fill="#3B82F6" />
          <rect x="62" y="62" width="42" height="42" rx="8" fill="#FACC15" />
          {/* Inner white pads */}
          <rect x="14" y="14" width="26" height="26" rx="5" fill="#F8FAFC" />
          <rect x="70" y="14" width="26" height="26" rx="5" fill="#F8FAFC" />
          <rect x="14" y="70" width="26" height="26" rx="5" fill="#F8FAFC" />
          <rect x="70" y="70" width="26" height="26" rx="5" fill="#F8FAFC" />
          {/* Center triangles */}
          <polygon points="44,44 55,55 44,66" fill="#EF4444" />
          <polygon points="44,44 66,44 55,55" fill="#22C55E" />
          <polygon points="66,44 66,66 55,55" fill="#FACC15" />
          <polygon points="44,66 66,66 55,55" fill="#3B82F6" />
          <circle cx="55" cy="55" r="7" fill="#0F172A" />
          <circle cx="55" cy="55" r="3" fill="#FACC15" />
          {/* Tokens */}
          <circle cx="22" cy="22" r="4.5" fill="#EF4444" stroke="#FFF" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="4.5" fill="#EF4444" stroke="#FFF" strokeWidth="1.5" />
          <circle cx="78" cy="22" r="4.5" fill="#22C55E" stroke="#FFF" strokeWidth="1.5" />
          <circle cx="88" cy="88" r="4.5" fill="#FACC15" stroke="#FFF" strokeWidth="1.5" />
          <circle cx="22" cy="88" r="4.5" fill="#3B82F6" stroke="#FFF" strokeWidth="1.5" />
        </g>
        {/* Floating decorative die */}
        <g transform="translate(184, 84) rotate(12)">
          <rect x="0" y="0" width="32" height="32" rx="7" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="9" cy="9" r="2.6" fill="#EF4444" />
          <circle cx="23" cy="9" r="2.6" fill="#EF4444" />
          <circle cx="9" cy="16" r="2.6" fill="#EF4444" />
          <circle cx="23" cy="16" r="2.6" fill="#EF4444" />
          <circle cx="9" cy="23" r="2.6" fill="#EF4444" />
          <circle cx="23" cy="23" r="2.6" fill="#EF4444" />
        </g>
      </svg>
    );
  }

  if (icon === 'snakes-and-ladders') {
    return (
      <svg viewBox="0 0 240 140" className="h-full w-full" aria-hidden="true">
        <rect width="240" height="140" fill="#131C31" />
        <g transform="translate(56, 18)" opacity="0.9">
          <rect x="0" y="0" width="128" height="104" rx="12" fill="#0F172A" stroke="#334155" strokeWidth="2" />
          {/* Board grid */}
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={8 + c * 28}
                y={8 + r * 22}
                width="24"
                height="18"
                rx="4"
                fill={(r + c) % 2 === 0 ? '#1E293B' : '#25344E'}
              />
            ))
          )}
          {/* Ladder */}
          <g stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round">
            <line x1="24" y1="90" x2="54" y2="22" />
            <line x1="38" y1="94" x2="68" y2="26" />
            <line x1="29" y1="78" x2="43" y2="82" strokeWidth="2.5" />
            <line x1="36" y1="62" x2="50" y2="66" strokeWidth="2.5" />
            <line x1="43" y1="46" x2="57" y2="50" strokeWidth="2.5" />
            <line x1="50" y1="30" x2="64" y2="34" strokeWidth="2.5" />
          </g>
          {/* Snake */}
          <path
            d="M104 20 C 86 34, 114 54, 92 70 C 78 80, 98 92, 86 96"
            fill="none"
            stroke="#22C55E"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <circle cx="104" cy="20" r="5" fill="#4ADE80" />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 240 140" className="h-full w-full" aria-hidden="true">
      <rect width="240" height="140" fill="#131C31" />
      <g transform="translate(64, 22)">
        {/* Claimed boxes */}
        <rect x="12" y="12" width="40" height="40" rx="6" fill="#3B82F6" fillOpacity="0.28" stroke="#60A5FA" strokeWidth="3" />
        <rect x="52" y="52" width="40" height="40" rx="6" fill="#EF4444" fillOpacity="0.28" stroke="#F87171" strokeWidth="3" />
        <line x1="52" y1="12" x2="92" y2="12" stroke="#FACC15" strokeWidth="3" strokeLinecap="round" />
        <line x1="12" y1="52" x2="12" y2="92" stroke="#475569" strokeWidth="3" strokeDasharray="4 4" strokeLinecap="round" />
        {/* Dots */}
        {[12, 52, 92].map((x) =>
          [12, 52, 92].map((y) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="5.5" fill="#F8FAFC" />
          ))
        )}
      </g>
    </svg>
  );
}

export function HubHome() {
  return (
    <HubLayout showFooter={true} showAdSlot={true}>
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Compact Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-br from-[#17233D] via-[#131C31] to-[#0E1628] p-6 sm:p-8 shadow-2xl">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-amber-400/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-blue-500/10 blur-3xl" />

          <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <div className="max-w-xl">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                Zero downloads · Instant mobile play
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                Roll the dice.{' '}
                <span className="text-amber-400">Rule the board.</span>
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-slate-300 leading-relaxed">
                {HUB_NAME} brings classic tabletop favorites right to your browser—play solo
                against sharp AI bots or pass your phone around with friends.
              </p>
            </div>

            <div className="shrink-0">
              <Link
                to="/games/ludo"
                onClick={() => soundManager.playClick()}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-amber-500/20 hover:bg-amber-300 active:scale-[0.98] transition-all"
              >
                Play Ludo Now
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Modular Game Grid */}
        <section className="mt-8" aria-labelledby="hub-games-heading">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 id="hub-games-heading" className="text-lg sm:text-xl font-extrabold text-white">
                Game Library
              </h2>
              <p className="text-xs text-slate-400">
                More tabletop classics are on the way—new titles plug right into the hub.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {GAME_REGISTRY.map((game) => {
              const isLive = game.status === 'live';

              const cardContent = (
                <article
                  className={`group flex h-full flex-col overflow-hidden rounded-2xl border transition-all ${
                    isLive
                      ? 'border-slate-700/90 bg-[#131C31] hover:border-amber-400/70 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-amber-500/10'
                      : 'border-slate-800/80 bg-[#10182B]/80 opacity-85'
                  }`}
                >
                  <div className="relative aspect-[12/7] w-full overflow-hidden border-b border-slate-800/80 bg-slate-950">
                    <GameThumbnail icon={game.icon} />
                    <div className="absolute left-3 top-3">
                      <Badge variant={isLive ? 'live' : 'coming_soon'} />
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="text-lg font-extrabold text-white group-hover:text-amber-300 transition-colors">
                      {game.name}
                    </h3>
                    {game.modeLabel && (
                      <p className="mt-1 inline-flex w-fit items-center rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        {game.modeLabel}
                      </p>
                    )}
                    <p className="mt-1 flex-1 text-xs sm:text-sm text-slate-400 leading-relaxed">
                      {game.description}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                      <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-slate-500" />
                          {game.playersLabel}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-500" />
                          {game.durationLabel}
                        </span>
                      </div>

                      {isLive ? (
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-400 group-hover:translate-x-0.5 transition-transform">
                          Play
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-500">
                          Soon
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );

              if (isLive) {
                return (
                  <Link
                    key={game.id}
                    to={game.route}
                    onClick={() => soundManager.playClick()}
                    className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-2xl"
                  >
                    {cardContent}
                  </Link>
                );
              }

              return (
                <div key={game.id} aria-disabled="true" className="cursor-not-allowed">
                  {cardContent}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </HubLayout>
  );
}
