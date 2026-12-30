import { useEffect, useState } from 'react';
import { ArrowLeft, Bot, Clock, Crown, Globe, Loader2 } from 'lucide-react';
import {
  getOrderedSeats,
  MATCHMAKING_COUNTDOWN_MS,
  serverNow,
  type RoomRecord,
} from '@/core/multiplayer';
import { AvatarIcon } from '@/core/profile';
import { soundManager } from '@/core/sound';
import { COLOR_LABELS, getColorsForMatch } from './engine';
import type { MatchState, PlayerColor } from './types';

const COLOR_DOT: Record<PlayerColor, string> = {
  red: 'bg-red-500',
  green: 'bg-green-500',
  yellow: 'bg-yellow-400',
  blue: 'bg-blue-500',
};

export function MatchmakingScreen({
  room,
  myUid,
  onCancel,
}: {
  room: RoomRecord<MatchState>;
  myUid: string;
  onCancel: () => void;
}) {
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    const deadline = room.matchmakingDeadlineMs ?? serverNow() + MATCHMAKING_COUNTDOWN_MS;
    return Math.max(0, deadline - serverNow());
  });

  useEffect(() => {
    const tick = () => {
      const deadline = room.matchmakingDeadlineMs;
      if (!deadline) {
        setRemainingMs(0);
        return;
      }
      setRemainingMs(Math.max(0, deadline - serverNow()));
    };
    tick();
    const id = window.setInterval(tick, 150);
    return () => window.clearInterval(id);
  }, [room.matchmakingDeadlineMs]);

  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const progressPct = Math.max(0, Math.min(100, (remainingMs / MATCHMAKING_COUNTDOWN_MS) * 100));
  const seatColors = getColorsForMatch(room.maxPlayers, 'red');
  const humanSeats = getOrderedSeats(room.seats).filter((s) => !s.isBot && Boolean(s.uid));

  return (
    <div className="mx-auto max-w-lg px-4 py-6 sm:py-8 space-y-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            soundManager.playClick();
            onCancel();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#131C31] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-600 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Cancel Search
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/90 px-3 py-1 text-[11px] font-bold text-slate-300">
          {room.speed === 'quick_5m' ? (
            <>
              <Clock className="h-3 w-3 text-amber-400" />
              Quick 5-Minute
            </>
          ) : (
            <>
              <Crown className="h-3 w-3 text-emerald-400" />
              Classic Mode
            </>
          )}
          <span className="text-slate-600">·</span>
          {room.maxPlayers} Players
        </span>
      </div>

      {/* Countdown Hero */}
      <div className="rounded-3xl border border-sky-400/35 bg-gradient-to-br from-[#162442] via-[#131C31] to-[#0E1629] p-6 text-center shadow-xl">
        <div className="mx-auto mb-3 relative flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-400/15 text-sky-300 ring-2 ring-sky-400/30">
          <Globe className="h-8 w-8" />
          <Loader2 className="absolute -bottom-1.5 -right-1.5 h-5 w-5 text-amber-300 animate-spin" />
        </div>

        <h1 className="text-2xl font-extrabold text-white">Finding Players…</h1>
        <p className="mt-1 text-xs text-slate-300">
          {remainingSeconds > 0
            ? `Match starts immediately when full, or adds AI bots in ${remainingSeconds}s.`
            : 'Filling remaining seats with bots and starting…'}
        </p>

        {/* Server-synced countdown progress bar */}
        <div className="mt-5">
          <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
            <span className="text-slate-400">
              {humanSeats.length} of {room.maxPlayers} players found
            </span>
            <span className="font-mono-tabular text-amber-300">{remainingSeconds}s</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900 border border-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-400 transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Seats */}
      <div className="rounded-2xl border border-slate-800 bg-[#131C31] p-4 space-y-2">
        {Array.from({ length: room.maxPlayers }).map((_, idx) => {
          const seat = room.seats[String(idx)];
          const color = (seat?.color ?? seatColors[idx] ?? 'red') as PlayerColor;

          if (!seat) {
            return (
              <div
                key={idx}
                className="flex items-center justify-between rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className={`h-3 w-3 rounded-full opacity-45 ${COLOR_DOT[color]}`} />
                  <span className="text-xs font-medium text-slate-500">
                    Searching for {COLOR_LABELS[color]} player…
                  </span>
                </div>
                <Bot className="h-3.5 w-3.5 text-slate-600" />
              </div>
            );
          }

          return (
            <div
              key={idx}
              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                seat.uid === myUid
                  ? 'border-amber-400/50 bg-amber-400/10'
                  : 'border-slate-800 bg-slate-900/75'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <AvatarIcon avatarId={seat.avatarId} size={30} />
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#131C31] bg-emerald-400" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">
                    {seat.name} {seat.uid === myUid ? '(You)' : ''}
                  </p>
                  <p className="text-[11px] text-slate-400">{COLOR_LABELS[color]}</p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                Ready
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
