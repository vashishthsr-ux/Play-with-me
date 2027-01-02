import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  Crown,
  Flame,
  Play,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { HubLayout } from '@/core/HubLayout';
import { AvatarIcon, useProfile } from '@/core/profile';
import { soundManager, useSound } from '@/core/sound';
import { AdBannerSlot } from '@/core/ui/AdBannerSlot';
import { Toast } from '@/core/ui/Toast';
import { ConfettiOverlay } from '../ludo/ConfettiOverlay';
import { Dice3D } from '../ludo/Dice3D';
import { buildSnakeWavePoints, getTileCenter, SnakesBoard } from './SnakesBoard';
import {
  applySnakesTurnOutcome,
  createSnakesMatchState,
  getCurrentPlayerColor,
  resolveSnakesRoll,
  rollFairDie,
} from './engine';
import {
  SNAKES_COLOR_LABELS,
  SNAKES_COLOR_ORDER,
  type FinishRule,
  type SnakesColor,
  type SnakesJump,
  type SnakesMatchConfig,
  type SnakesMatchState,
  type SnakesMode,
  type SnakesTurnOutcome,
} from './types';

const COLOR_BADGE_STYLE: Record<
  SnakesColor,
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

const DICE_ROLL_DURATION_MS = 700;
const HOP_STEP_MS = 165;
const GLIDE_FRAMES = 14;
const GLIDE_FRAME_MS = 38;

export function SnakesAndLaddersGame() {
  const { profile } = useProfile();
  const { muted, toggleMute } = useSound();

  // Mode selector state
  const [selectedMode, setSelectedMode] = useState<SnakesMode>('vs_bots');
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);
  const [finishRule, setFinishRule] = useState<FinishRule>('exact_100');
  const [passNames, setPassNames] = useState<Record<SnakesColor, string>>({
    red: '',
    blue: 'Player 2',
    green: 'Player 3',
    yellow: 'Player 4',
  });

  // Active match state
  const [match, setMatch] = useState<SnakesMatchState | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  const [pendingDiceValue, setPendingDiceValue] = useState<number | null>(null);
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);
  const [animatedTileByColor, setAnimatedTileByColor] = useState<
    Partial<Record<SnakesColor, number>>
  >({});
  const [glidingCoordByColor, setGlidingCoordByColor] = useState<
    Partial<Record<SnakesColor, { x: number; y: number }>>
  >({});
  const [hoppingColor, setHoppingColor] = useState<SnakesColor | null>(null);
  const [hopTick, setHopTick] = useState(0);
  const [highlightJump, setHighlightJump] = useState<SnakesJump | null>(null);

  // Toast with its own dedicated timer ref so toasts always auto-dismiss cleanly
  const [toast, setToast] = useState<{
    message: string;
    tone: 'info' | 'warning' | 'success';
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Animation & bot timer refs (cleaned up independently of toastTimerRef)
  const animationTimersRef = useRef<number[]>([]);
  const botTimerRef = useRef<number | null>(null);
  const matchIdRef = useRef<string | null>(null);

  // Responsive square board measurement
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const [boardSizePx, setBoardSizePx] = useState(340);

  const showToast = useCallback(
    (message: string, tone: 'info' | 'warning' | 'success' = 'info', durationMs = 2400) => {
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

  const clearActionTimers = useCallback(() => {
    for (const id of animationTimersRef.current) {
      window.clearTimeout(id);
    }
    animationTimersRef.current = [];
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }, []);

  const scheduleAnimationTimer = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      animationTimersRef.current = animationTimersRef.current.filter((t) => t !== id);
      fn();
    }, delayMs);
    animationTimersRef.current.push(id);
    return id;
  }, []);

  // Clean up ALL timers on unmount
  useEffect(() => {
    return () => {
      clearActionTimers();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [clearActionTimers]);

  // Keep board perfectly square and fitted within flex-1 min-h-0
  useEffect(() => {
    if (!match) return;
    const container = boardContainerRef.current;
    if (!container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const maxSquare = Math.floor(Math.min(rect.width - 12, rect.height - 8, 560));
      if (maxSquare > 120) {
        setBoardSizePx(maxSquare);
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [match !== null]);

  const resetVisualAnimations = useCallback(() => {
    setIsRolling(false);
    setPendingDiceValue(null);
    setIsAnimatingMove(false);
    setAnimatedTileByColor({});
    setGlidingCoordByColor({});
    setHoppingColor(null);
    setHighlightJump(null);
  }, []);

  const startMatchWithConfig = useCallback(
    (config: SnakesMatchConfig) => {
      clearActionTimers();
      resetVisualAnimations();
      const fresh = createSnakesMatchState(config);
      matchIdRef.current = fresh.matchId;
      setMatch(fresh);
      soundManager.playClick();
    },
    [clearActionTimers, resetVisualAnimations]
  );

  const handleStartFromSelector = useCallback(() => {
    startMatchWithConfig({
      mode: selectedMode,
      playerCount,
      finishRule,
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
    finishRule,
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
    clearActionTimers();
    resetVisualAnimations();
    matchIdRef.current = null;
    setMatch(null);
    soundManager.playClick();
  }, [clearActionTimers, resetVisualAnimations]);

  const commitOutcome = useCallback(
    (activeMatchId: string, outcome: SnakesTurnOutcome) => {
      if (matchIdRef.current !== activeMatchId) return;
      setAnimatedTileByColor({});
      setGlidingCoordByColor({});
      setHoppingColor(null);
      setHighlightJump(null);
      setIsAnimatingMove(false);

      setMatch((prev) => {
        if (!prev || prev.matchId !== activeMatchId) return prev;
        return applySnakesTurnOutcome(prev, outcome);
      });

      if (outcome.wonMatch) {
        soundManager.playWinFanfare();
      }
    },
    []
  );

  const executeRoll = useCallback(
    (currentMatch: SnakesMatchState) => {
      if (currentMatch.phase !== 'playing') return;
      const activeMatchId = currentMatch.matchId;
      const rolled = rollFairDie();
      const outcome = resolveSnakesRoll(currentMatch, rolled);

      setIsRolling(true);
      setPendingDiceValue(rolled);
      soundManager.playDiceRoll();

      scheduleAnimationTimer(() => {
        if (matchIdRef.current !== activeMatchId) return;
        setIsRolling(false);
        setPendingDiceValue(null);

        // Update displayed resting die face immediately
        setMatch((prev) =>
          prev && prev.matchId === activeMatchId ? { ...prev, lastDiceValue: rolled } : prev
        );

        // Handle non-moving outcomes (3rd consecutive 6 or Exact 100 overshoot)
        if (outcome.forfeitedThirdSix) {
          soundManager.playTurnSkip();
          showToast(outcome.message, 'warning', 2300);
          setIsAnimatingMove(true);
          scheduleAnimationTimer(() => commitOutcome(activeMatchId, outcome), 450);
          return;
        }

        if (outcome.overshotExact) {
          soundManager.playTurnSkip();
          showToast(outcome.message, 'info', 2100);
          setIsAnimatingMove(true);
          scheduleAnimationTimer(() => commitOutcome(activeMatchId, outcome), 420);
          return;
        }

        // Step-by-step square hops
        setIsAnimatingMove(true);
        const steps = outcome.stepPath;
        steps.forEach((tile, idx) => {
          scheduleAnimationTimer(() => {
            if (matchIdRef.current !== activeMatchId) return;
            setAnimatedTileByColor({ [outcome.actorColor]: tile });
            setHoppingColor(outcome.actorColor);
            setHopTick((t) => t + 1);
            soundManager.playTokenHop(idx);
          }, idx * HOP_STEP_MS);
        });

        const hopsFinishedMs = Math.max(1, steps.length) * HOP_STEP_MS + 90;

        if (outcome.bouncedBack && !outcome.jump) {
          scheduleAnimationTimer(() => {
            if (matchIdRef.current !== activeMatchId) return;
            showToast(`Bounced off 100 to Tile ${outcome.finalTile}!`, 'info', 2000);
          }, hopsFinishedMs - 60);
        }

        // Smooth glide along ladder or wavy snake body
        if (outcome.jump) {
          const jump = outcome.jump;
          scheduleAnimationTimer(() => {
            if (matchIdRef.current !== activeMatchId) return;
            setHoppingColor(null);
            setHighlightJump(jump);

            if (jump.kind === 'ladder') {
              soundManager.playHomeChime();
              showToast(`Ladder boost! ${jump.from} → ${jump.to}`, 'success', 2300);
            } else {
              soundManager.playCapture();
              showToast(`Oops! Snake slide ${jump.from} → ${jump.to}`, 'warning', 2300);
            }

            const glidePts =
              jump.kind === 'snake'
                ? buildSnakeWavePoints(jump.from, jump.to, GLIDE_FRAMES)
                : Array.from({ length: GLIDE_FRAMES + 1 }, (_, i) => {
                    const start = getTileCenter(jump.from);
                    const end = getTileCenter(jump.to);
                    const t = i / GLIDE_FRAMES;
                    return {
                      x: start.x + (end.x - start.x) * t,
                      y: start.y + (end.y - start.y) * t,
                    };
                  });

            glidePts.forEach((pt, frameIdx) => {
              scheduleAnimationTimer(() => {
                if (matchIdRef.current !== activeMatchId) return;
                setGlidingCoordByColor({ [outcome.actorColor]: pt });
              }, frameIdx * GLIDE_FRAME_MS);
            });

            scheduleAnimationTimer(
              () => commitOutcome(activeMatchId, outcome),
              (glidePts.length + 1) * GLIDE_FRAME_MS + 60
            );
          }, hopsFinishedMs);
        } else {
          if (outcome.grantsBonusRoll) {
            scheduleAnimationTimer(() => {
              if (matchIdRef.current !== activeMatchId) return;
              showToast('Rolled a 6 — Bonus Roll!', 'success', 1800);
            }, hopsFinishedMs - 50);
          }
          scheduleAnimationTimer(() => commitOutcome(activeMatchId, outcome), hopsFinishedMs + 60);
        }
      }, DICE_ROLL_DURATION_MS);
    },
    [commitOutcome, scheduleAnimationTimer, showToast]
  );

  // Automatic bot turn loop
  useEffect(() => {
    if (!match || match.phase !== 'playing' || isRolling || isAnimatingMove) return;
    const activeColor = getCurrentPlayerColor(match);
    const activePlayer = match.players[activeColor];
    if (!activePlayer?.isBot) return;

    botTimerRef.current = window.setTimeout(() => {
      botTimerRef.current = null;
      executeRoll(match);
    }, 520);

    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [executeRoll, isAnimatingMove, isRolling, match]);

  // 1. Offline Mode Selector Screen
  if (!match) {
    const activePassColors = SNAKES_COLOR_ORDER.slice(0, playerCount);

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
                <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                  <TrendingUp className="h-3.5 w-3.5" />
                  10×10 Classic Zigzag Board
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                  Snakes &amp; Ladders
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-300">
                  Climb 8 lucky ladders, dodge 8 sneaky serpents, and race to Tile 100.
                </p>
              </div>
              <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
                <Crown className="h-7 w-7" />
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
                    Solo race against 1–3 automated AI rivals.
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
                    2, 3, or 4 friends sharing one device offline.
                  </p>
                </div>
              </button>
            </div>
          </section>

          {/* Step 2: Player Count */}
          <section className="mt-5">
            <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              2. Players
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
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            )}
          </section>

          {/* Step 3: Finish Rule */}
          <section className="mt-5">
            <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              3. Finish Rule at Tile 100
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setFinishRule('exact_100');
                }}
                className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                  finishRule === 'exact_100'
                    ? 'border-emerald-400 bg-emerald-400/10'
                    : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-white">Exact 100</span>
                  <Crown className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Must land on 100 exactly — overshooting skips your turn.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setFinishRule('bounce_back');
                }}
                className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                  finishRule === 'bounce_back'
                    ? 'border-amber-400 bg-amber-400/10'
                    : 'border-slate-800 bg-[#131C31] hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-white">Bounce Back</span>
                  <Zap className="h-4 w-4 text-amber-400" />
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Overshooting 100 bounces your pawn backward (watch out for 99!).
                </p>
              </button>
            </div>
          </section>

          {/* Start Button */}
          <div className="mt-6">
            <button
              type="button"
              onClick={handleStartFromSelector}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-4 text-sm font-extrabold text-slate-950 shadow-xl shadow-amber-500/20 hover:bg-amber-300 active:scale-[0.99] transition-all cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Snakes &amp; Ladders
            </button>
          </div>
        </div>
      </HubLayout>
    );
  }

  // 2. Active Zero-Scroll Gameplay Screen
  const activeColor = getCurrentPlayerColor(match);
  const activePlayer = match.players[activeColor]!;
  const canHumanRoll =
    match.phase === 'playing' && !activePlayer.isBot && !isRolling && !isAnimatingMove;

  const statusPrompt = (() => {
    if (match.phase === 'finished') return match.lastMessage;
    if (isRolling) return `${activePlayer.name} is rolling…`;
    if (isAnimatingMove) return match.lastMessage;
    if (activePlayer.isBot) return `${activePlayer.name} is getting ready to roll…`;
    return match.consecutiveSixes > 0
      ? `Bonus roll! Tap dice (${match.consecutiveSixes}/2 sixes)`
      : 'Tap the dice to roll';
  })();

  const winnerPlayer = match.winnerColor ? match.players[match.winnerColor] : null;

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-[#0B1120] text-slate-100 select-none">
      <Toast message={toast?.message ?? null} tone={toast?.tone ?? 'info'} />
      <ConfettiOverlay active={match.phase === 'finished'} />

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

        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-0.5 text-[11px] font-bold text-slate-200">
          {match.config.finishRule === 'exact_100' ? (
            <Crown className="h-3 w-3 text-emerald-400" />
          ) : (
            <Zap className="h-3 w-3 text-amber-400" />
          )}
          {match.config.finishRule === 'exact_100' ? 'Exact 100' : 'Bounce Back'}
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

      {/* 2. Player Strip */}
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
            const displayedTile = animatedTileByColor[color] ?? p.tile;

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
                <span className="shrink-0 rounded-md bg-slate-900/90 px-1.5 py-0.5 font-mono-tabular text-[10px] font-extrabold text-amber-300">
                  {displayedTile === 0 ? 'Start' : `#${displayedTile}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Centered Responsive 10x10 Board */}
      <div
        ref={boardContainerRef}
        className="flex-1 min-h-0 w-full flex items-center justify-center px-1.5 py-1"
      >
        <SnakesBoard
          turnOrder={match.turnOrder}
          players={match.players}
          activeColor={activeColor}
          animatedTileByColor={animatedTileByColor}
          glidingCoordByColor={glidingCoordByColor}
          hoppingColor={hoppingColor}
          hopTick={hopTick}
          highlightJump={highlightJump}
          boardSizePx={boardSizePx}
        />
      </div>

      {/* 4. Tactile Dice & Turn Tray */}
      <div className="mx-auto w-full max-w-[560px] h-[72px] shrink-0 px-2.5 pb-1 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 rounded-2xl border border-slate-800 bg-[#131C31]/95 px-3.5 py-2 flex items-center gap-2.5">
          <span
            className={`h-3 w-3 shrink-0 rounded-full ${COLOR_BADGE_STYLE[activeColor].dot} ring-2 ring-white/30`}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-extrabold text-white">
              {activePlayer.name}{' '}
              <span className={`font-semibold ${COLOR_BADGE_STYLE[activeColor].text}`}>
                ({SNAKES_COLOR_LABELS[activeColor]})
              </span>
            </p>
            <p className="truncate text-[11px] font-medium text-slate-300">{statusPrompt}</p>
          </div>
          {canHumanRoll && (
            <button
              type="button"
              onClick={() => executeRoll(match)}
              className="shrink-0 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-md shadow-amber-500/20 hover:bg-amber-300 active:scale-95 transition-all cursor-pointer"
            >
              ROLL
            </button>
          )}
        </div>

        <Dice3D
          key={match.matchId}
          value={match.lastDiceValue}
          rollTargetValue={pendingDiceValue}
          rolling={isRolling}
          canRoll={canHumanRoll}
          accentColor={activeColor}
          onRoll={() => {
            if (canHumanRoll) executeRoll(match);
          }}
        />
      </div>

      {/* 5. Fixed Bottom Ad Banner Slot */}
      <AdBannerSlot />

      {/* Victory Modal */}
      {match.phase === 'finished' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="snakes-victory-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-amber-400/40 bg-[#131C31] p-5 shadow-2xl">
            <div className="flex flex-col items-center text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300 ring-2 ring-amber-400/35">
                <Trophy className="h-7 w-7" />
              </div>
              <h2 id="snakes-victory-title" className="text-2xl font-extrabold text-white">
                {winnerPlayer ? `${winnerPlayer.name} Wins!` : 'Match Complete!'}
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-300">
                Reached Tile 100 in{' '}
                {match.config.finishRule === 'exact_100' ? 'Exact 100' : 'Bounce Back'} mode.
              </p>
            </div>

            {/* Rankings Table */}
            <div className="mt-4 space-y-2">
              {match.rankings.map((color, idx) => {
                const p = match.players[color]!;
                const isWinner = color === match.winnerColor;
                return (
                  <div
                    key={color}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                      isWinner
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

                    <div className="flex items-center gap-2.5 font-mono-tabular text-[11px] font-semibold text-slate-300 shrink-0">
                      <span
                        title="Ladders climbed"
                        className="inline-flex items-center gap-0.5 text-emerald-300"
                      >
                        <TrendingUp className="h-3 w-3" />
                        {p.stats.laddersClimbed}
                      </span>
                      <span
                        title="Snakes hit"
                        className="inline-flex items-center gap-0.5 text-rose-300"
                      >
                        <Flame className="h-3 w-3" />
                        {p.stats.snakesHit}
                      </span>
                      <span
                        title="Final tile"
                        className="font-bold text-amber-300 min-w-[42px] text-right"
                      >
                        {p.tile === 0 ? 'Start' : `T${p.tile}`}
                      </span>
                    </div>
                  </div>
                );
              })}
              <p className="text-center text-[10px] text-slate-500">
                Stats: Ladders Climbed · Snakes Hit · Final Tile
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
