import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  Clock,
  Crown,
  Globe,
  KeyRound,
  Loader2,
  Play,
  Users,
} from 'lucide-react';
import { isFirebaseConfigured, sanitizeRoomCode } from '@/core/multiplayer';
import { Badge } from '@/core/ui/Badge';
import { useProfile } from '@/core/profile';
import { soundManager } from '@/core/sound';
import { pickBotNames } from './botAI';
import { CLOCKWISE_COLORS, COLOR_LABELS, getColorsForMatch } from './engine';
import { FirebaseSetupNotice } from './FirebaseSetupNotice';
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
  onCreatePrivateRoom,
  onJoinPrivateRoom,
  onStartOnlineMatchmaking,
  onlineBusy = false,
  onlineError = null,
  initialMode = 'vs_bots',
}: {
  onStartMatch: (config: MatchConfig) => void;
  onCreatePrivateRoom: (params: { maxPlayers: 2 | 3 | 4; speed: LudoSpeed }) => Promise<void>;
  onJoinPrivateRoom: (roomCode: string) => Promise<void>;
  onStartOnlineMatchmaking: (params: { maxPlayers: 2 | 4; speed: LudoSpeed }) => Promise<void>;
  onlineBusy?: boolean;
  onlineError?: string | null;
  initialMode?: LudoMode;
}) {
  const { profile } = useProfile();
  const [mode, setMode] = useState<LudoMode>(initialMode);
  const [friendsTab, setFriendsTab] = useState<'create' | 'join'>('create');
  const [joinCode, setJoinCode] = useState('');
  const [speed, setSpeed] = useState<LudoSpeed>('classic');
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);
  const [onlinePlayerCount, setOnlinePlayerCount] = useState<2 | 4>(2);
  const [humanColor, setHumanColor] = useState<PlayerColor>('red');

  const firebaseReady = isFirebaseConfigured();
  const activeColors = getColorsForMatch(playerCount, humanColor);
  const isLocalMode = mode === 'vs_bots' || mode === 'pass_and_play';

  const handleStartLocal = () => {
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
          Rules &amp; Scoring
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
              Play solo vs. bots, pass around locally, invite friends, or jump into quick online matches.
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

            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setMode('private_room');
              }}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                mode === 'private_room'
                  ? 'border-emerald-400 bg-emerald-500/10 ring-2 ring-emerald-400/25 shadow-lg shadow-emerald-500/10'
                  : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
                <KeyRound className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-white">Play with Friends</p>
                  <Badge variant="live" label="Private Room" />
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  6-digit room codes &amp; one-tap WhatsApp invites.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setMode('online_match');
              }}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                mode === 'online_match'
                  ? 'border-sky-400 bg-sky-500/10 ring-2 ring-sky-400/25 shadow-lg shadow-sky-500/10'
                  : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-400/15 text-indigo-300">
                <Globe className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-white">Play Online</p>
                  <Badge variant="live" label="Quick Match" />
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Instant matchmaking with 10s smart bot backfill.
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Online Unconfigured Fallback */}
        {!isLocalMode && !firebaseReady && (
          <FirebaseSetupNotice onSwitchLocal={(nextMode) => setMode(nextMode)} />
        )}

        {/* Play with Friends (Create / Join Tabs) */}
        {mode === 'private_room' && firebaseReady && (
          <section className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-800 bg-[#131C31] p-1.5">
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setFriendsTab('create');
                }}
                className={`rounded-xl py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  friendsTab === 'create'
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Create Room
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setFriendsTab('join');
                }}
                className={`rounded-xl py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  friendsTab === 'join'
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Join Room
              </button>
            </div>

            {onlineError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                {onlineError}
              </div>
            )}

            {friendsTab === 'create' ? (
              <>
                {/* Speed */}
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
                    <p className="mt-1 text-xs text-slate-400">4 tokens each. First all Home wins.</p>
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
                    <p className="mt-1 text-xs text-slate-400">2 tokens + 5:00 synced timer.</p>
                  </button>
                </div>

                {/* Room Size */}
                <div className="rounded-2xl border border-slate-800 bg-[#131C31] p-4">
                  <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Room Size
                  </span>
                  <div className="grid grid-cols-3 gap-2.5">
                    {([2, 3, 4] as const).map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => {
                          soundManager.playClick();
                          setPlayerCount(count);
                        }}
                        className={`rounded-xl border py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                          playerCount === count
                            ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                            : 'border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {count} Players
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={onlineBusy}
                  onClick={() => {
                    soundManager.playClick();
                    void onCreatePrivateRoom({ maxPlayers: playerCount, speed });
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-400 to-teal-300 px-6 py-4 text-base font-extrabold text-slate-950 shadow-xl shadow-emerald-500/20 hover:brightness-105 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {onlineBusy ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <KeyRound className="h-5 w-5" />
                  )}
                  {onlineBusy ? 'Creating Room…' : 'Create Private Room'}
                </button>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinCode.length === 6 && !onlineBusy) {
                    soundManager.playClick();
                    void onJoinPrivateRoom(joinCode);
                  }
                }}
                className="rounded-2xl border border-slate-800 bg-[#131C31] p-5 space-y-4"
              >
                <div>
                  <label
                    htmlFor="ludo-room-code-input"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2"
                  >
                    Enter 6-Digit Room Code
                  </label>
                  <input
                    id="ludo-room-code-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="482910"
                    value={joinCode}
                    onChange={(e) => setJoinCode(sanitizeRoomCode(e.target.value))}
                    className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-center font-mono-tabular text-2xl font-extrabold tracking-[0.28em] text-white placeholder:text-slate-600 focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={joinCode.length !== 6 || onlineBusy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-400 to-teal-300 px-6 py-4 text-base font-extrabold text-slate-950 shadow-xl shadow-emerald-500/20 hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  {onlineBusy ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Play className="h-5 w-5 fill-slate-950" />
                  )}
                  {onlineBusy ? 'Joining Room…' : 'Join Private Room'}
                </button>
              </form>
            )}
          </section>
        )}

        {/* Play Online (Quick Matchmaking) */}
        {mode === 'online_match' && firebaseReady && (
          <section className="space-y-4">
            {onlineError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                {onlineError}
              </div>
            )}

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
                <p className="mt-1 text-xs text-slate-400">4 tokens each. Classic full race.</p>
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
                <p className="mt-1 text-xs text-slate-400">2 tokens + 5:00 server-synced timer.</p>
              </button>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#131C31] p-4">
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Match Size
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                {([2, 4] as const).map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      setOnlinePlayerCount(count);
                    }}
                    className={`rounded-xl border py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      onlinePlayerCount === count
                        ? 'border-sky-400 bg-sky-400/15 text-sky-200'
                        : 'border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {count} Players
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                Matches start immediately when full, or backfill open seats with smart bots after 10 seconds.
              </p>
            </div>

            <button
              type="button"
              disabled={onlineBusy}
              onClick={() => {
                soundManager.playClick();
                void onStartOnlineMatchmaking({ maxPlayers: onlinePlayerCount, speed });
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 via-sky-400 to-cyan-300 px-6 py-4 text-base font-extrabold text-slate-950 shadow-xl shadow-sky-500/20 hover:brightness-105 disabled:opacity-50 transition-all cursor-pointer"
            >
              {onlineBusy ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Globe className="h-5 w-5" />
              )}
              {onlineBusy ? 'Connecting…' : 'Find Online Match'}
            </button>
          </section>
        )}

        {/* Local Modes Configuration (Play vs. Bots / Pass & Play) */}
        {isLocalMode && (
          <>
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
              onClick={handleStartLocal}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-400 to-yellow-300 px-6 py-4 text-base font-extrabold text-slate-950 shadow-xl shadow-amber-500/25 hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
            >
              <Play className="h-5 w-5 fill-slate-950" />
              Start Ludo Match
            </button>
          </>
        )}
      </div>
    </div>
  );
}
