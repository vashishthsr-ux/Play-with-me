import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  Brain,
  Flame,
  Grid3X3,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HubLayout } from '@/core/HubLayout';
import { AvatarIcon, useProfile } from '@/core/profile';
import { soundManager, useSound } from '@/core/sound';
import { AdBannerSlot } from '@/core/ui/AdBannerSlot';
import { Toast } from '@/core/ui/Toast';
import { ConfettiOverlay } from '../ludo/ConfettiOverlay';
import { DotsAndBoxesBoard } from './DotsAndBoxesBoard';
import { chooseDotsBotEdge } from './botAI';
import { applyDotsEdgeMove, createDotsMatchState, getCurrentDotsColor } from './engine';
import {
  DOTS_COLOR_LABELS,
  DOTS_COLOR_ORDER,
  type BotDifficulty,
  type DotsColor,
  type DotsMatchConfig,
  type DotsMatchState,
  type DotsMode,
  type GridSize,
} from './types';

const COLOR_BADGE_STYLE: Record<
  DotsColor,
  { dot: string; text: string; ring: string; border: string; bg: string }
> = {
  red: {
    dot: 'bg-red-500',
    text: 'text-red-300',
    ring: 'ring-red-400/70',
    border: 'border-red-500/60',
    bg: 'bg-red-500/12',
  },
  blue: {
    dot: 'bg-blue-500',
    text: 'text-blue-300',
    ring: 'ring-blue-400/70',
    border: 'border-blue-500/60',
    bg: 'bg-blue-500/12',
  },
  green: {
    dot: 'bg-emerald-500',
    text: 'text-emerald-300',
    ring: 'ring-emerald-400/70',
    border: 'border-emerald-500/60',
    bg: 'bg-emerald-500/12',
  },
  yellow: {
    dot: 'bg-yellow-400',
    text: 'text-yellow-300',
    ring: 'ring-yellow-300/80',
    border: 'border-yellow-400/60',
    bg: 'bg-yellow-400/12',
  },
};

const GRID_OPTIONS: ReadonlyArray<{ size: GridSize; label: string; subtitle: string }> = [
  { size: 3, label: '3×3 Quick', subtitle: '9 boxes' },
  { size: 4, label: '4×4 Classic', subtitle: '16 boxes' },
  { size: 5, label: '5×5 Pro', subtitle: '25 boxes' },
];

export function DotsAndBoxesGame() {
  const { profile } = useProfile();
  const { muted, toggleMute } = useSound();

  // Mode selector state
  const [selectedMode, setSelectedMode] = useState<DotsMode>('vs_bots');
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);
  const [gridSize, setGridSize] = useState<GridSize>(4);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('smart');
  const [passNames, setPassNames] = useState<Record<DotsColor, string>>({
    red: '',
    blue: 'Player 2',
    green: 'Player 3',
    yellow: 'Player 4',
  });

  // Active match state
  const [match, setMatch] = useState<DotsMatchState | null>(null);

  // Separate toastTimerRef so toasts always auto-dismiss cleanly
  const [toast, setToast] = useState<{
    message: string;
    tone: 'info' | 'warning' | 'success';
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const botTimerRef = useRef<number | null>(null);

  // Responsive board measurement
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const [boardSizePx, setBoardSizePx] = useState(340);

  const showToast = useCallback(
    (message: string, tone: 'info' | 'warning' | 'success' = 'info', durationMs = 2100) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ message, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, durationMs);
    },
    []
  );

  const clearBotTimer = useCallback(() => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }, []);

  // Clean up all timers on unmount
  useEffect(() => {
    return () => {
      clearBotTimer();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [clearBotTimer]);

  // Measure available board space inside flex-1 min-h-0
  useEffect(() => {
    if (!match) return;
    const container = boardContainerRef.current;
    if (!container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const maxSquare = Math.floor(Math.min(rect.width - 12, rect.height - 8, 540));
      if (maxSquare > 120) {
        setBoardSizePx(maxSquare);
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [match !== null]);

  const startMatchWithConfig = useCallback(
    (config: DotsMatchConfig) => {
      clearBotTimer();
      const fresh = createDotsMatchState(config);
      setMatch(fresh);
      soundManager.playClick();
    },
    [clearBotTimer]
  );

  const handleStartFromSelector = useCallback(() => {
    startMatchWithConfig({
      mode: selectedMode,
      playerCount,
      gridSize,
      botDifficulty,
      humanName: profile.nickname,
      humanAvatarId: profile.avatarId,
      passAndPlayNames:
        selectedMode === 'pass_and_play'
          ? {
              red: passNames.red.trim() || profile.nickname,
              blue: passNames.blue.trim() || 'Player 2',
              green: passNames.green.trim() || 'Player 3',
              yellow: passNames.yellow.trim() || 'Player 4',
            }
          : undefined,
    });
  }, [
    botDifficulty,
    gridSize,
    passNames,
    playerCount,
    profile.avatarId,
    profile.nickname,
    selectedMode,
    startMatchWithConfig,
  ]);

  const handlePlayAgain = useCallback(() => {
    if (!match) return;
    startMatchWithConfig(match.config);
  }, [match, startMatchWithConfig]);

  const handleBackToModes = useCallback(() => {
    clearBotTimer();
    setMatch(null);
    soundManager.playClick();
  }, [clearBotTimer]);

  const commitEdge = useCallback(
    (edgeKey: string) => {
      setMatch((prev) => {
        if (!prev || prev.phase !== 'playing') return prev;
        const outcome = applyDotsEdgeMove(prev, edgeKey);
        if (outcome.state === prev) return prev;

        if (outcome.finished) {
          soundManager.playWinFanfare();
        } else if (outcome.capturedBoxIds.length === 2) {
          soundManager.playHomeChime();
          showToast('Double box capture! Bonus turn!', 'success', 2000);
        } else if (outcome.capturedBoxIds.length === 1) {
          soundManager.playCapture();
          showToast('Box claimed! Bonus turn!', 'success', 1600);
        } else {
          soundManager.playTokenHop(0);
        }

        return outcome.state;
      });
    },
    [showToast]
  );

  // Automatic bot turn loop
  useEffect(() => {
    if (!match || match.phase !== 'playing') return;
    const activeColor = getCurrentDotsColor(match);
    const activePlayer = match.players[activeColor];
    if (!activePlayer?.isBot) return;

    const delayMs = match.lastClaimedBoxIds.length > 0 ? 340 : 480;
    botTimerRef.current = window.setTimeout(() => {
      botTimerRef.current = null;
      const chosen = chooseDotsBotEdge(match);
      if (chosen) {
        commitEdge(chosen);
      }
    }, delayMs);

    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [commitEdge, match]);

  // 1. Offline Mode Selector Screen
  if (!match) {
    const activePassColors = DOTS_COLOR_ORDER.slice(0, playerCount);

    return (
      <HubLayout showFooter={false} showAdSlot={true}>
        <div className="mx-auto max-w-2xl px-4 py-5 sm:py-8">
          <div className="mb-4 flex items-center justify-between">
            <Link
              to="/"
              onClick={() => soundManager.playClick()}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#131C31] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 hover:text-white transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Hub
            </Link>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Offline · Bots &amp; Pass &amp; Play
            </span>
          </div>

          {/* Compact Game Hero */}
          <div className="rounded-3xl border border-slate-800 bg-gradient-to-br from-[#17233D] via-[#131C31] to-[#0E1628] p-5 shadow-xl">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-300">
                  <Grid3X3 className="h-3.5 w-3.5" />
                  Tactical Chain-Combo Board
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                  Dots &amp; Boxes
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-300">
                  Connect adjacent dots, complete boxes for bonus turns, and outsmart your rivals.
                </p>
              </div>
              <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-sky-400/30 bg-sky-400/10 text-sky-300">
                <Grid3X3 className="h-7 w-7" />
              </div>
            </div>
          </div>

          {/* Step 1: Choose Mode */}
          <section className="mt-5">
            <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              1. Choose Mode
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setSelectedMode('vs_bots');
                }}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  selectedMode === 'vs_bots'
                    ? 'border-amber-400 bg-amber-400/10 shadow-lg shadow-amber-500/10'
                    : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    selectedMode === 'vs_bots'
                      ? 'bg-amber-400/20 text-amber-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-white">Play vs. Bots</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Challenge 1–3 Easy or Smart chain-reading AI bots.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setSelectedMode('pass_and_play');
                }}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  selectedMode === 'pass_and_play'
                    ? 'border-sky-400 bg-sky-400/10 shadow-lg shadow-sky-500/10'
                    : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    selectedMode === 'pass_and_play'
                      ? 'bg-sky-400/20 text-sky-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-white">Pass &amp; Play</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    2, 3, or 4 local players taking turns on one screen.
                  </p>
                </div>
              </button>
            </div>
          </section>

          {/* Step 2: Grid Size */}
          <section className="mt-5">
            <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              2. Grid Size
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {GRID_OPTIONS.map((opt) => (
                <button
                  key={opt.size}
                  type="button"
                  onClick={() => {
                    soundManager.playClick();
                    setGridSize(opt.size);
                  }}
                  className={`rounded-2xl border py-3 px-2.5 text-center transition-all cursor-pointer ${
                    gridSize === opt.size
                      ? 'border-sky-400 bg-sky-400/12 text-sky-200'
                      : 'border-slate-800 bg-[#131C31] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <p className="text-xs sm:text-sm font-extrabold">{opt.label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{opt.subtitle}</p>
                </button>
              ))}
            </div>
          </section>

          {/* Step 3: Player Count */}
          <section className="mt-5">
            <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              3. Players
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {([2, 3, 4] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => {
                    soundManager.playClick();
                    setPlayerCount(count);
                  }}
                  className={`rounded-2xl border py-3 px-3 text-center transition-all cursor-pointer ${
                    playerCount === count
                      ? 'border-amber-400 bg-amber-400/12 text-amber-200'
                      : 'border-slate-800 bg-[#131C31] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <p className="text-sm font-extrabold">{count} Players</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {selectedMode === 'vs_bots'
                      ? `You + ${count - 1} Bot${count > 2 ? 's' : ''}`
                      : `${count} Local Seats`}
                  </p>
                </button>
              ))}
            </div>

            {selectedMode === 'pass_and_play' && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-2xl border border-slate-800 bg-[#10182B] p-3.5">
                {activePassColors.map((color, idx) => (
                  <label key={color} className="flex items-center gap-2">
                    <span
                      className={`h-3 w-3 shrink-0 rounded-full ${COLOR_BADGE_STYLE[color].dot}`}
                    />
                    <input
                      type="text"
                      maxLength={16}
                      value={idx === 0 ? passNames.red || profile.nickname : passNames[color]}
                      onChange={(e) =>
                        setPassNames((prev) => ({ ...prev, [color]: e.target.value }))
                      }
                      placeholder={idx === 0 ? profile.nickname : `Player ${idx + 1}`}
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            )}
          </section>

          {/* Step 4: Bot Difficulty (only for Play vs. Bots) */}
          {selectedMode === 'vs_bots' && (
            <section className="mt-5">
              <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-400">
                4. Bot Difficulty
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick();
                    setBotDifficulty('easy');
                  }}
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    botDifficulty === 'easy'
                      ? 'border-emerald-400 bg-emerald-400/10'
                      : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-white">Easy</span>
                    <Sparkles className="h-4 w-4 text-emerald-400" />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Captures open boxes, otherwise plays casual moves.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick();
                    setBotDifficulty('smart');
                  }}
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    botDifficulty === 'smart'
                      ? 'border-amber-400 bg-amber-400/10'
                      : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-white">Smart</span>
                    <Brain className="h-4 w-4 text-amber-400" />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Avoids 3-sided gifts and sacrifices only the shortest chain.
                  </p>
                </button>
              </div>
            </section>
          )}

          {/* Start Button */}
          <div className="mt-6">
            <button
              type="button"
              onClick={handleStartFromSelector}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-4 text-sm font-extrabold text-slate-950 shadow-xl shadow-amber-500/20 hover:bg-amber-300 active:scale-[0.99] transition-all cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Dots &amp; Boxes
            </button>
          </div>
        </div>
      </HubLayout>
    );
  }

  // 2. Active Zero-Scroll Gameplay Screen
  const activeColor = getCurrentDotsColor(match);
  const activePlayer = match.players[activeColor]!;
  const isHumanTurn = match.phase === 'playing' && !activePlayer.isBot;
  const remainingBoxes = match.totalBoxes - match.claimedBoxCount;
  const winnerPlayer =
    match.result?.winnerColor ? match.players[match.result.winnerColor] : null;

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-[#0B1120] text-slate-100 select-none">
      <Toast message={toast?.message ?? null} tone={toast?.tone ?? 'info'} />
      <ConfettiOverlay active={match.phase === 'finished' && !match.result?.isDraw} />

      {/* 1. Compact Top Bar */}
      <header className="h-11 shrink-0 border-b border-slate-800/80 bg-[#0D1426] px-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleBackToModes}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Modes
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-0.5 font-mono-tabular text-[11px] font-bold text-slate-200">
          <Grid3X3 className="h-3 w-3 text-sky-400" />
          {match.config.gridSize}×{match.config.gridSize} · {remainingBoxes} left
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePlayAgain}
            title="Restart match"
            aria-label="Restart match"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
            )}
          </button>
        </div>
      </header>

      {/* 2. Scoreboard Strip */}
      <div className="mx-auto w-full max-w-[560px] shrink-0 px-2 pt-1.5">
        <div
          className={`grid gap-1.5 ${
            match.turnOrder.length === 2
              ? 'grid-cols-2'
              : match.turnOrder.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-2'
          }`}
        >
          {match.turnOrder.map((color) => {
            const p = match.players[color]!;
            const isActive = color === activeColor && match.phase === 'playing';
            const style = COLOR_BADGE_STYLE[color];

            return (
              <div
                key={color}
                className={`flex items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5 transition-all ${
                  isActive
                    ? `${style.border} ${style.bg} ring-1 ${style.ring}`
                    : 'border-slate-800/90 bg-[#131C31]/80 opacity-80'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                  <AvatarIcon avatarId={p.avatarId} size={22} />
                  <span className="truncate text-[11px] font-bold text-white">{p.name}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {p.currentStreak >= 2 && (
                    <span className="inline-flex items-center text-[10px] font-bold text-amber-300">
                      <Flame className="h-3 w-3" />
                      {p.currentStreak}
                    </span>
                  )}
                  <span className="rounded-md bg-slate-900/90 px-1.5 py-0.5 font-mono-tabular text-[11px] font-extrabold text-amber-300">
                    {p.score}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Centered Responsive Dots & Boxes Board */}
      <div
        ref={boardContainerRef}
        className="flex-1 min-h-0 w-full flex items-center justify-center px-1.5 py-1"
      >
        <DotsAndBoxesBoard
          gridSize={match.config.gridSize}
          edges={match.edges}
          boxes={match.boxes}
          players={match.players}
          activeColor={activeColor}
          lastEdgeId={match.lastEdgeId}
          lastClaimedBoxIds={match.lastClaimedBoxIds}
          interactive={isHumanTurn}
          boardSizePx={boardSizePx}
          onSelectEdge={commitEdge}
        />
      </div>

      {/* 4. Compact Turn Status Bar */}
      <div className="mx-auto w-full max-w-[560px] h-[64px] shrink-0 px-2.5 pb-1 flex items-center">
        <div className="w-full rounded-2xl border border-slate-800 bg-[#131C31]/95 px-3.5 py-2 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`h-3 w-3 shrink-0 rounded-full ${COLOR_BADGE_STYLE[activeColor].dot} ring-2 ring-white/30`}
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-white">
                {activePlayer.name}{' '}
                <span className={`font-semibold ${COLOR_BADGE_STYLE[activeColor].text}`}>
                  ({DOTS_COLOR_LABELS[activeColor]})
                </span>
              </p>
              <p className="truncate text-[11px] font-medium text-slate-300">
                {match.phase === 'finished'
                  ? match.lastMessage
                  : activePlayer.isBot
                    ? `${activePlayer.name} is thinking…`
                    : match.lastClaimedBoxIds.length > 0
                      ? 'Bonus turn! Tap another dashed edge.'
                      : 'Tap any dashed edge to draw a line'}
              </p>
            </div>
          </div>

          {match.config.mode === 'vs_bots' && (
            <span className="shrink-0 rounded-full border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-300">
              {match.config.botDifficulty === 'smart' ? 'Smart AI' : 'Easy AI'}
            </span>
          )}
        </div>
      </div>

      {/* 5. Fixed Bottom Ad Banner Slot */}
      <AdBannerSlot />

      {/* Victory / Draw Modal */}
      {match.phase === 'finished' && match.result && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dots-victory-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-amber-400/40 bg-[#131C31] p-5 shadow-2xl">
            <div className="flex flex-col items-center text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300 ring-2 ring-amber-400/35">
                <Trophy className="h-7 w-7" />
              </div>

              <h2 id="dots-victory-title" className="text-2xl font-extrabold text-white">
                {match.result.isDraw
                  ? "It's a Draw!"
                  : `${winnerPlayer?.name ?? 'Winner'} Wins!`}
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-300">
                {match.result.isDraw
                  ? `Tied at the top on the ${match.config.gridSize}×${match.config.gridSize} board.`
                  : `Claimed ${winnerPlayer?.score ?? 0} of ${match.totalBoxes} boxes.`}
              </p>
            </div>

            {/* Rankings Table */}
            <div className="mt-4 space-y-2">
              {match.result.rankings.map((color, idx) => {
                const p = match.players[color]!;
                const isTop =
                  match.result?.winnerColor === color ||
                  match.result?.tiedColors.includes(color);
                return (
                  <div
                    key={color}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                      isTop
                        ? 'border-amber-400/50 bg-amber-400/10'
                        : 'border-slate-800 bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-tabular text-xs font-bold text-slate-400 w-4">
                        #{idx + 1}
                      </span>
                      <AvatarIcon avatarId={p.avatarId} size={24} />
                      <span className="truncate text-xs font-bold text-white">{p.name}</span>
                    </div>

                    <div className="flex items-center gap-3 font-mono-tabular text-[11px] font-semibold text-slate-300 shrink-0">
                      <span
                        title="Best streak"
                        className="inline-flex items-center gap-0.5 text-sky-300"
                      >
                        <Flame className="h-3 w-3" />
                        {p.bestStreak}
                      </span>
                      <span
                        title="Boxes scored"
                        className="font-bold text-amber-300 min-w-[44px] text-right"
                      >
                        {p.score} box{p.score === 1 ? '' : 'es'}
                      </span>
                    </div>
                  </div>
                );
              })}
              <p className="text-center text-[10px] text-slate-500">
                Stats: Best Streak · Boxes Scored
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handlePlayAgain}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Play Again
              </button>
              <Link
                to="/"
                onClick={() => soundManager.playClick()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-xs font-bold text-slate-200 hover:border-slate-500 hover:text-white transition-colors"
              >
                Back to Hub
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
