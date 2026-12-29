import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  Clock,
  Crown,
  Globe,
  KeyRound,
  Play,
  Users,
} from 'lucide-react';
import { Badge } from '@/core/ui/Badge';
import { useProfile } from '@/core/profile';
import { soundManager } from '@/core/sound';
import { pickBotNames } from './botAI';
import { CLOCKWISE_COLORS, COLOR_LABELS, getColorsForMatch } from './engine';
import type { LudoMode, LudoSpeed, MatchConfig, PlayerColor } from './types';

const COLOR_SWATCH: Record<
  PlayerColor,
  { bg: string; ring: string; border: string; text: string }
> = {
  red: {
    bg: 'bg-red-500',
    ring: 'ring-red-400',
    border: 'border-red-400',
    text: 'text-red-300',
  },
  green: {
    bg: 'bg-green-500',
    ring: 'ring-green-400',
    border: 'border-green-400',
    text: 'text-green-300',
  },
  yellow: {
    bg: 'bg-yellow-400',
    ring: 'ring-yellow-300',
    border: 'border-yellow-300',
    text: 'text-yellow-300',
  },
  blue: {
    bg: 'bg-blue-500',
    ring: 'ring-blue-400',
    border: 'border-blue-400',
    text: 'text-blue-300',
  },
};

export function LudoModeSelector({
  onStartMatch,
}: {
  onStartMatch: (config: MatchConfig) => void;
}) {
  const { profile } = useProfile();
  const [mode, setMode] = useState<LudoMode>('vs_bots');
  const [speed, setSpeed] = useState<LudoSpeed>('classic');
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);
  const [humanColor, setHumanColor] = useState<PlayerColor>('red');

  const activeColors = getColorsForMatch(playerCount, humanColor);

  const handleStart = () => {
    soundManager.playClick();
    const botCount = mode === 'vs_bots' ? playerCount - 1 : 0;
    const botNames = botCount > 0 ? pickBotNames(botCount, profile.nickname) : [];
    const localPlayerNames =
      mode === 'pass_and_play'
        ? activeColors.map((c, idx) =>
            idx === 0 ? profile.nickname : `${COLOR_LABELS[c]} Player`
          )
        : undefined;

    onStartMatch({
      mode,
      speed,
      playerCount,
      humanColor,
      humanName: profile.nickname,
      humanAvatarId: profile.avatarId,
      botNames,
      localPlayerNames,
    });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-8">
      <div className="mb-5 flex items-center justify-between">
        <Link
          to="/"
          onClick={() => soundManager.playClick()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#131C31] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-600 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Hub
        </Link>

        <Link
          to="/how-to-play-ludo"
          onClick={() => soundManager.playClick()}
          className="text-xs font-semibold text-amber-300/90 hover:text-amber-200 transition-colors"
        >
          Rules & Scoring
        </Link>
      </div>

      {/* Title Banner */}
      <div className="mb-6 rounded-2xl border border-slate-800/90 bg-gradient-to-br from-[#162038] via-[#131C31] to-[#0F172A] p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-2">
              <Badge variant="live" />
              <span className="text-[11px] font-semibold text-slate-400">
                15×15 Classic Board
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Ludo Arena
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              Pick a mode, choose your speed, and roll straight into a match.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900/90 p-2 border border-slate-800 shrink-0">
            <span className="h-4 w-4 rounded-sm bg-red-500" />
            <span className="h-4 w-4 rounded-sm bg-green-500" />
            <span className="h-4 w-4 rounded-sm bg-blue-500" />
            <span className="h-4 w-4 rounded-sm bg-yellow-400" />
          </div>
        </div>
      </div>

      <div className="space-y-5">
        {/* Mode Selection */}
        <section aria-labelledby="ludo-mode-heading">
          <h2
            id="ludo-mode-heading"
            className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400"
          >
            1. Choose Mode
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setMode('vs_bots');
              }}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                mode === 'vs_bots'
                  ? 'border-amber-400 bg-amber-400/10 ring-2 ring-amber-400/25 shadow-lg shadow-amber-500/10'
                  : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Play vs. Bots</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  1 human vs. 1–3 smart AI bots with tactical priorities.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setMode('pass_and_play');
              }}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                mode === 'pass_and_play'
                  ? 'border-amber-400 bg-amber-400/10 ring-2 ring-amber-400/25 shadow-lg shadow-amber-500/10'
                  : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Pass &amp; Play</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  2, 3, or 4 local players sharing the same device.
                </p>
              </div>
            </button>

            {/* Phase 3 Ready Buttons */}
            <button
              type="button"
              disabled
              className="flex items-start gap-3 rounded-2xl border border-slate-800/80 bg-[#10182B]/70 p-4 text-left opacity-75 cursor-not-allowed"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-400">
                <KeyRound className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-slate-200">Play with Friends</p>
                  <Badge variant="next_update" />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Private Room Code matches with friends anywhere.
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled
              className="flex items-start gap-3 rounded-2xl border border-slate-800/80 bg-[#10182B]/70 p-4 text-left opacity-75 cursor-not-allowed"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-400">
                <Globe className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-slate-200">Play Online</p>
                  <Badge variant="next_update" />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Instant online matchmaking against live opponents.
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Speed Toggle */}
        <section aria-labelledby="ludo-speed-heading">
          <h2
            id="ludo-speed-heading"
            className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400"
          >
            2. Game Speed
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setSpeed('classic');
              }}
              className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                speed === 'classic'
                  ? 'border-emerald-400 bg-emerald-500/10 ring-2 ring-emerald-400/20'
                  : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Crown className="h-4 w-4 text-emerald-400" />
                Classic Mode
              </div>
              <p className="mt-1 text-xs text-slate-400">
                4 tokens each. First to bring all 4 tokens Home wins.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setSpeed('quick_5m');
              }}
              className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                speed === 'quick_5m'
                  ? 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/20'
                  : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Clock className="h-4 w-4 text-amber-400" />
                Quick 5-Minute
              </div>
              <p className="mt-1 text-xs text-slate-400">
                2 tokens + 5:00 timer. +1/tile, +20/capture, +50/Home.
              </p>
            </button>
          </div>
        </section>

        {/* Player Count & Color */}
        <section className="rounded-2xl border border-slate-800 bg-[#131C31] p-4 space-y-4">
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              3. {mode === 'vs_bots' ? 'Opponents (AI Bots)' : 'Local Players'}
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {([2, 3, 4] as const).map((count) => {
                const selected = playerCount === count;
                const label =
                  mode === 'vs_bots'
                    ? count === 2
                      ? '1v1 Bot'
                      : `vs ${count - 1} Bots`
                    : `${count} Players`;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      setPlayerCount(count);
                    }}
                    className={`rounded-xl border py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      selected
                        ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                        : 'border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              4. {mode === 'vs_bots' ? 'Your Color' : 'Starting Corner (Player 1)'}
            </span>
            <div className="grid grid-cols-4 gap-2.5">
              {CLOCKWISE_COLORS.map((color) => {
                const selected = humanColor === color;
                const swatch = COLOR_SWATCH[color];
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      setHumanColor(color);
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border py-2.5 px-2 transition-all cursor-pointer ${
                      selected
                        ? `${swatch.border} bg-slate-900 ring-2 ${swatch.ring}/40`
                        : 'border-slate-800 bg-slate-900/50 hover:border-slate-600'
                    }`}
                  >
                    <span
                      className={`h-6 w-6 rounded-full ${swatch.bg} shadow-inner border-2 border-white/80`}
                    />
                    <span className="text-xs font-bold text-slate-200">
                      {COLOR_LABELS[color]}
                    </span>
                  </button>
                );
              })}
            </div>
            {playerCount === 2 && (
              <p className="mt-2 text-[11px] text-slate-400">
                2-player matches seat players in diagonally opposite corners:{' '}
                <span className={`font-semibold ${COLOR_SWATCH[activeColors[0]].text}`}>
                  {COLOR_LABELS[activeColors[0]]}
                </span>{' '}
                vs.{' '}
                <span className={`font-semibold ${COLOR_SWATCH[activeColors[1]].text}`}>
                  {COLOR_LABELS[activeColors[1]]}
                </span>
                .
              </p>
            )}
          </div>
        </section>

        {/* Start CTA */}
        <button
          type="button"
          onClick={handleStart}
          className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-400 to-yellow-300 px-6 py-4 text-base font-extrabold text-slate-950 shadow-xl shadow-amber-500/25 hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
        >
          <Play className="h-5 w-5 fill-slate-950" />
          Start Ludo Match
        </button>
      </div>
    </div>
  );
}
