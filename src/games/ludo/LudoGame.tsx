import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  Clock,
  Crown,
  Flame,
  Home,
  RotateCcw,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AvatarIcon } from '@/core/profile';
import { soundManager, useSound } from '@/core/sound';
import { AdBannerSlot } from '@/core/ui/AdBannerSlot';
import { Toast } from '@/core/ui/Toast';
import { HubLayout } from '@/core/HubLayout';
import { chooseBotMove, getBotThinkDelayMs } from './botAI';
import { ConfettiOverlay } from './ConfettiOverlay';
import { Dice3D } from './Dice3D';
import {
  advanceTurnAfterSkip,
  applyDiceRoll,
  applyMove,
  COLOR_LABELS,
  createMatchState,
  getAutoMoveOption,
  getCurrentPlayerColor,
  getTokenAnchorCoord,
  rollFairDice,
  tickQuickTimer,
} from './engine';
import { LudoBoard, type CaptureBurst } from './LudoBoard';
import { LudoModeSelector } from './LudoModeSelector';
import type { MatchConfig, MatchState, MoveOption, PlayerColor, PlayerState } from './types';

const BADGE_STYLE: Record<
  PlayerColor,
  {
    border: string;
    activeBg: string;
    dot: string;
    text: string;
  }
> = {
  red: {
    border: 'border-red-500/80',
    activeBg: 'bg-red-500/15 shadow-red-500/20',
    dot: 'bg-red-500',
    text: 'text-red-300',
  },
  green: {
    border: 'border-green-500/80',
    activeBg: 'bg-green-500/15 shadow-green-500/20',
    dot: 'bg-green-500',
    text: 'text-green-300',
  },
  yellow: {
    border: 'border-yellow-400/85',
    activeBg: 'bg-yellow-400/15 shadow-yellow-400/20',
    dot: 'bg-yellow-400',
    text: 'text-yellow-300',
  },
  blue: {
    border: 'border-blue-500/80',
    activeBg: 'bg-blue-500/15 shadow-blue-500/20',
    dot: 'bg-blue-500',
    text: 'text-blue-300',
  },
};

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function PlayerCornerBadge({
  player,
  color,
  isActive,
  tokensPerPlayer,
  showScore,
  align,
}: {
  player: PlayerState | null;
  color: PlayerColor;
  isActive: boolean;
  tokensPerPlayer: 2 | 4;
  showScore: boolean;
  align: 'left' | 'right';
}) {
  const st = BADGE_STYLE[color];

  if (!player) {
    return (
      <div
        className={`h-11 flex-1 rounded-xl border border-slate-800/40 bg-slate-900/20 px-2.5 flex items-center ${
          align === 'right' ? 'justify-end' : 'justify-start'
        }`}
      >
        <span className="text-[10px] font-medium text-slate-700 select-none">Empty Seat</span>
      </div>
    );
  }

  return (
    <div
      className={`h-11 flex-1 min-w-0 rounded-xl border px-2 flex items-center gap-2 transition-all ${
        align === 'right' ? 'flex-row-reverse text-right' : 'flex-row text-left'
      } ${
        isActive
          ? `${st.border} ${st.activeBg} shadow-md ring-1 ring-white/20`
          : 'border-slate-800/90 bg-[#131C31]/85'
      }`}
    >
      <div className="relative shrink-0">
        <AvatarIcon avatarId={player.avatarId} size={28} />
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0B1120] ${st.dot}`}
        />
      </div>

      <div className="min-w-0 flex-1">
        <div
          className={`flex items-center gap-1 ${
            align === 'right' ? 'justify-end' : 'justify-start'
          }`}
        >
          {player.isBot && <Bot className="h-3 w-3 shrink-0 text-slate-400" />}
          <span className="truncate text-xs font-bold text-white leading-tight">
            {player.name}
          </span>
        </div>

        <div
          className={`mt-0.5 flex items-center gap-1.5 ${
            align === 'right' ? 'justify-end' : 'justify-start'
          }`}
        >
          {/* Home token progress dots */}
          <div className="flex items-center gap-0.5" aria-label={`${player.stats.tokensHome} of ${tokensPerPlayer} home`}>
            {Array.from({ length: tokensPerPlayer }).map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 w-1.5 rounded-full ${
                  idx < player.stats.tokensHome ? st.dot : 'bg-slate-700'
                }`}
              />
            ))}
          </div>
          {showScore && (
            <span className="font-mono-tabular text-[10px] font-bold text-amber-300">
              {player.stats.score}pt
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function LudoGame() {
  const { muted, toggleMute } = useSound();
  const [activeConfig, setActiveConfig] = useState<MatchConfig | null>(null);
  const [match, setMatch] = useState<MatchState | null>(null);
  const matchRef = useRef<MatchState | null>(null);
  matchRef.current = match;

  // Animation states
  const [isRolling, setIsRolling] = useState(false);
  const [pendingDiceValue, setPendingDiceValue] = useState<number | null>(null);
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);
  const [animatedProgress, setAnimatedProgress] = useState<Record<string, number>>({});
  const [animatedAnchorByTokenId, setAnimatedAnchorByTokenId] = useState<Record<string, { row: number; col: number }>>({});
  const [captureReturningTokenIds, setCaptureReturningTokenIds] = useState<string[]>([]);
  const [hoppingTokenId, setHoppingTokenId] = useState<string | null>(null);
  const [yardExitingTokenId, setYardExitingTokenId] = useState<string | null>(null);
  const [hopRevision, setHopRevision] = useState(0);
  const [captureBurst, setCaptureBurst] = useState<CaptureBurst | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'warning' | 'success' } | null>(null);

  // Responsive zero-scroll square board measurement
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const [boardSizePx, setBoardSizePx] = useState<number>(340);

  // Timers cleanup ref
  const timeoutsRef = useRef<number[]>([]);
  const clearAllTimeouts = useCallback(() => {
    timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutsRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timeoutsRef.current.push(id);
    return id;
  }, []);

  const showToast = useCallback(
    (message: string, tone: 'info' | 'warning' | 'success' = 'info', durationMs = 1500) => {
      setToast({ message, tone });
      schedule(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, durationMs);
    },
    [schedule]
  );

  // Measure available board square inside 100dvh container
  useEffect(() => {
    const el = boardContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const pad = 10;
      const side = Math.max(220, Math.floor(Math.min(rect.width - pad, rect.height - pad)));
      setBoardSizePx(side);
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [match !== null]);

  useEffect(() => {
    return () => clearAllTimeouts();
  }, [clearAllTimeouts]);

  const startMatch = useCallback(
    (config: MatchConfig) => {
      clearAllTimeouts();
      setIsRolling(false);
      setPendingDiceValue(null);
      setIsAnimatingMove(false);
      setAnimatedProgress({});
      setAnimatedAnchorByTokenId({});
      setCaptureReturningTokenIds([]);
      setHoppingTokenId(null);
      setYardExitingTokenId(null);
      setHopRevision(0);
      setCaptureBurst(null);
      setToast(null);
      setActiveConfig(config);
      setMatch(createMatchState(config));
    },
    [clearAllTimeouts]
  );

  const handlePlayAgain = useCallback(() => {
    if (!activeConfig) return;
    soundManager.playClick();
    startMatch(activeConfig);
  }, [activeConfig, startMatch]);

  const handleExitToModes = useCallback(() => {
    soundManager.playClick();
    clearAllTimeouts();
    setMatch(null);
  }, [clearAllTimeouts]);

  // Quick 5-Minute Mode 1-second countdown timer
  useEffect(() => {
    if (!match || match.speed !== 'quick_5m' || match.phase === 'finished') return;
    const intervalId = window.setInterval(() => {
      setMatch((prev) => {
        if (!prev || prev.phase === 'finished') return prev;
        const next = tickQuickTimer(prev);
        if (next.phase === 'finished') {
          soundManager.playWinFanfare();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [match?.matchId, match?.speed, match?.phase === 'finished']);

  // Execute step-by-step animated move then commit pure engine state
  const executeAnimatedMove = useCallback(
    (move: MoveOption) => {
      setIsAnimatingMove(true);
      setYardExitingTokenId(move.unlocksFromYard ? move.tokenId : null);
      const steps = move.pathProgress;
      const stepDelayMs = 150;

      steps.forEach((progressStep, idx) => {
        schedule(() => {
          soundManager.playTokenHop(idx);
          setHoppingTokenId(move.tokenId);
          setHopRevision((revision) => revision + 1);
          setAnimatedProgress((prev) => ({ ...prev, [move.tokenId]: progressStep }));
        }, idx * stepDelayMs);
      });

      const finishDelay = Math.max(steps.length * stepDelayMs, stepDelayMs) + 35;
      schedule(() => {
        setHoppingTokenId(null);
        setYardExitingTokenId(null);

        if (move.capturesTokenIds.length > 0) {
          soundManager.playCapture();
          const dest = getTokenAnchorCoord(move.color, 0, move.toProgress);
          setCaptureBurst({
            id: Date.now(),
            row: dest.row,
            col: dest.col,
            color: move.color,
          });
          showToast('Captured! +20 pts & Bonus Roll!', 'success', 1400);

          const currentTokens = matchRef.current?.tokens ?? [];
          const startAnchors: Record<string, { row: number; col: number }> = {};
          const yardAnchors: Record<string, { row: number; col: number }> = {};
          for (const capturedId of move.capturesTokenIds) {
            const captured = currentTokens.find((token) => token.id === capturedId);
            if (!captured) continue;
            startAnchors[capturedId] = dest;
            yardAnchors[capturedId] = getTokenAnchorCoord(captured.color, captured.slotIndex, -1);
          }

          // Keep the captured pieces visible at the capture tile, then glide them home.
          setAnimatedAnchorByTokenId((prev) => ({ ...prev, ...startAnchors }));
          const captureFlashMs = 120;
          schedule(() => {
            setAnimatedAnchorByTokenId((prev) => ({ ...prev, ...yardAnchors }));
            setCaptureReturningTokenIds(move.capturesTokenIds);
          }, captureFlashMs);

          schedule(() => {
            setAnimatedProgress({});
            setAnimatedAnchorByTokenId({});
            setCaptureReturningTokenIds([]);
            setMatch((prev) => {
              if (!prev) return prev;
              const next = applyMove(prev, move.tokenId);
              if (next.phase === 'finished') soundManager.playWinFanfare();
              return next;
            });
            setIsAnimatingMove(false);
          }, captureFlashMs + 350 + 30);
          return;
        }

        if (move.reachesHome) {
          soundManager.playHomeChime();
          showToast('Reached Home! +50 pts & Bonus Roll!', 'success', 1400);
        }

        setAnimatedProgress({});
        setAnimatedAnchorByTokenId({});
        setMatch((prev) => {
          if (!prev) return prev;
          const next = applyMove(prev, move.tokenId);
          if (next.phase === 'finished') soundManager.playWinFanfare();
          return next;
        });
        setIsAnimatingMove(false);
      }, finishDelay);
    },
    [schedule, showToast]
  );

  // Trigger a dice roll (used by both humans and bots)
  const triggerDiceRoll = useCallback(() => {
    if (!match || match.phase !== 'awaiting_roll' || isRolling || isAnimatingMove) return;

    setIsRolling(true);
    soundManager.playDiceRoll();
    const rolledValue = rollFairDice(match);
    setPendingDiceValue(rolledValue);

    schedule(() => {
      setIsRolling(false);
      setPendingDiceValue(null);
      setMatch((prev) => {
        if (!prev || prev.phase !== 'awaiting_roll') return prev;
        const next = applyDiceRoll(prev, rolledValue);
        if (next.phase === 'no_valid_moves') {
          soundManager.playTurnSkip();
          showToast('No valid moves', 'warning', 1000);
        } else if (next.phase === 'three_sixes_forfeit') {
          soundManager.playTurnSkip();
          showToast('Three 6s in a row! Turn forfeited.', 'warning', 1100);
        }
        return next;
      });
    }, 710);
  }, [match, isRolling, isAnimatingMove, schedule, showToast]);

  // Auto-advance after 1s on 'no_valid_moves' or 'three_sixes_forfeit'
  useEffect(() => {
    if (!match) return;
    if (match.phase !== 'no_valid_moves' && match.phase !== 'three_sixes_forfeit') return;

    const id = schedule(() => {
      setMatch((prev) => (prev ? advanceTurnAfterSkip(prev) : prev));
    }, 1000);

    return () => window.clearTimeout(id);
  }, [match?.phase, match?.turnNumber, match?.diceValue, schedule]);

  // Smart Auto-Move for human player when only 1 distinct legal move exists (or all stacked identically)
  useEffect(() => {
    if (!match || match.phase !== 'awaiting_move' || isAnimatingMove || isRolling) return;
    const currentColor = getCurrentPlayerColor(match);
    const currentPlayer = match.players[currentColor];
    if (!currentPlayer || currentPlayer.isBot) return;

    const autoMove = getAutoMoveOption(match.validMoves);
    if (!autoMove) return;

    const id = schedule(() => {
      executeAnimatedMove(autoMove);
    }, 280);

    return () => window.clearTimeout(id);
  }, [match, isAnimatingMove, isRolling, schedule, executeAnimatedMove]);

  // Smart Bot AI Turn Loop (0.8s–1.4s realistic thinking delay before rolling AND before moving)
  useEffect(() => {
    if (!match || match.phase === 'finished' || isRolling || isAnimatingMove) return;
    const currentColor = getCurrentPlayerColor(match);
    const currentPlayer = match.players[currentColor];
    if (!currentPlayer?.isBot) return;

    if (match.phase === 'awaiting_roll') {
      const delay = getBotThinkDelayMs();
      const id = schedule(() => {
        triggerDiceRoll();
      }, delay);
      return () => window.clearTimeout(id);
    }

    if (match.phase === 'awaiting_move') {
      const chosen = chooseBotMove(match);
      if (!chosen) return;
      const delay = getBotThinkDelayMs();
      const id = schedule(() => {
        executeAnimatedMove(chosen);
      }, delay);
      return () => window.clearTimeout(id);
    }
  }, [match, isRolling, isAnimatingMove, schedule, triggerDiceRoll, executeAnimatedMove]);

  const handleSelectToken = useCallback(
    (tokenId: string) => {
      if (!match || match.phase !== 'awaiting_move' || isAnimatingMove || isRolling) return;
      const currentColor = getCurrentPlayerColor(match);
      if (match.players[currentColor]?.isBot) return;
      const move = match.validMoves.find((m) => m.tokenId === tokenId);
      if (!move) return;
      executeAnimatedMove(move);
    },
    [match, isAnimatingMove, isRolling, executeAnimatedMove]
  );

  // Mode Selector Screen
  if (!match) {
    return (
      <HubLayout showFooter={false} showAdSlot={true}>
        <LudoModeSelector onStartMatch={startMatch} />
      </HubLayout>
    );
  }

  const activeColor = getCurrentPlayerColor(match);
  const activePlayer = match.players[activeColor]!;
  const isHumanTurn = !activePlayer.isBot;
  const canHumanRoll =
    isHumanTurn && match.phase === 'awaiting_roll' && !isRolling && !isAnimatingMove;
  const canHumanMove =
    isHumanTurn && match.phase === 'awaiting_move' && !isRolling && !isAnimatingMove;

  const statusPrompt = (() => {
    if (match.phase === 'finished') return match.lastEvent.message;
    if (isRolling) return `${activePlayer.name} is rolling…`;
    if (match.phase === 'no_valid_moves') return 'No valid moves — passing turn…';
    if (match.phase === 'three_sixes_forfeit') return 'Three 6s in a row! Turn forfeited.';
    if (activePlayer.isBot) {
      return match.phase === 'awaiting_roll'
        ? `${activePlayer.name} is thinking…`
        : `${activePlayer.name} rolled ${match.diceValue}…`;
    }
    if (match.phase === 'awaiting_move') {
      return `Rolled ${match.diceValue} — tap a glowing token!`;
    }
    return match.consecutiveSixes > 0
      ? `Bonus roll! Tap dice (${match.consecutiveSixes}/2 sixes)`
      : 'Tap the dice to roll';
  })();

  const winnerPlayer =
    match.result?.winnerColor ? match.players[match.result.winnerColor] : null;

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-[#0B1120] text-slate-100 select-none">
      <Toast message={toast?.message ?? null} tone={toast?.tone ?? 'info'} />
      <ConfettiOverlay active={match.phase === 'finished'} />

      {/* 1. Compact Top Bar */}
      <header className="h-11 shrink-0 border-b border-slate-800/80 bg-[#0D1426] px-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleExitToModes}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Modes
        </button>

        <div className="flex items-center gap-2">
          {match.speed === 'quick_5m' && match.remainingSeconds !== null ? (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 font-mono-tabular text-xs font-bold ${
                match.remainingSeconds <= 30
                  ? 'border-rose-500/70 bg-rose-500/15 text-rose-300 animate-pulse'
                  : 'border-amber-400/50 bg-amber-400/10 text-amber-300'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {formatClock(match.remainingSeconds)}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-0.5 text-[11px] font-bold text-slate-300">
              <Crown className="h-3 w-3 text-emerald-400" />
              Classic Ludo
            </span>
          )}
        </div>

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

      {/* 2. Top Corner Player Badges (Red = Top-Left, Green = Top-Right) */}
      <div className="mx-auto w-full max-w-[560px] shrink-0 px-2 pt-1.5 flex items-center gap-2">
        <PlayerCornerBadge
          player={match.players.red}
          color="red"
          isActive={activeColor === 'red' && match.phase !== 'finished'}
          tokensPerPlayer={match.tokensPerPlayer}
          showScore={match.speed === 'quick_5m'}
          align="left"
        />
        <PlayerCornerBadge
          player={match.players.green}
          color="green"
          isActive={activeColor === 'green' && match.phase !== 'finished'}
          tokensPerPlayer={match.tokensPerPlayer}
          showScore={match.speed === 'quick_5m'}
          align="right"
        />
      </div>

      {/* 3. Centered Responsive Square 15x15 Board */}
      <div
        ref={boardContainerRef}
        className="flex-1 min-h-0 w-full flex items-center justify-center px-1.5 py-1"
      >
        <LudoBoard
          tokens={match.tokens}
          activeColor={activeColor}
          validMoves={match.validMoves}
          interactive={canHumanMove}
          animatedProgressByTokenId={animatedProgress}
          animatedAnchorByTokenId={animatedAnchorByTokenId}
          hoppingTokenId={hoppingTokenId}
          yardExitingTokenId={yardExitingTokenId}
          hopRevision={hopRevision}
          captureReturningTokenIds={captureReturningTokenIds}
          captureBurst={captureBurst}
          boardSizePx={boardSizePx}
          onSelectToken={handleSelectToken}
        />
      </div>

      {/* 4. Bottom Corner Player Badges (Blue = Bottom-Left, Yellow = Bottom-Right) */}
      <div className="mx-auto w-full max-w-[560px] shrink-0 px-2 pb-1 flex items-center gap-2">
        <PlayerCornerBadge
          player={match.players.blue}
          color="blue"
          isActive={activeColor === 'blue' && match.phase !== 'finished'}
          tokensPerPlayer={match.tokensPerPlayer}
          showScore={match.speed === 'quick_5m'}
          align="left"
        />
        <PlayerCornerBadge
          player={match.players.yellow}
          color="yellow"
          isActive={activeColor === 'yellow' && match.phase !== 'finished'}
          tokensPerPlayer={match.tokensPerPlayer}
          showScore={match.speed === 'quick_5m'}
          align="right"
        />
      </div>

      {/* 5. Tactile Dice & Turn Tray */}
      <div className="mx-auto w-full max-w-[560px] h-[74px] shrink-0 px-2.5 pb-1.5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 rounded-2xl border border-slate-800 bg-[#131C31]/95 px-3.5 py-2 flex items-center gap-2.5">
          <span
            className={`h-3 w-3 shrink-0 rounded-full ${BADGE_STYLE[activeColor].dot} ring-2 ring-white/30`}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-extrabold text-white">
              {activePlayer.name}{' '}
              <span className={`font-semibold ${BADGE_STYLE[activeColor].text}`}>
                ({COLOR_LABELS[activeColor]})
              </span>
            </p>
            <p className="truncate text-[11px] font-medium text-slate-300">
              {statusPrompt}
            </p>
          </div>
          {canHumanRoll && (
            <button
              type="button"
              onClick={triggerDiceRoll}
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
          onRoll={triggerDiceRoll}
        />
      </div>

      {/* 6. Reserved Fixed 50px Bottom Banner Ad Slot */}
      <AdBannerSlot />

      {/* Victory / Draw Modal */}
      {match.phase === 'finished' && match.result && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-amber-400/40 bg-[#131C31] p-5 shadow-2xl">
            <div className="flex flex-col items-center text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300 ring-2 ring-amber-400/35">
                <Trophy className="h-7 w-7" />
              </div>

              <h2 id="victory-modal-title" className="text-2xl font-extrabold text-white">
                {match.result.isDraw
                  ? "It's a Draw!"
                  : `${winnerPlayer?.name ?? 'Winner'} Wins!`}
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-300">
                {match.result.reason === 'all_tokens_home'
                  ? `Brought all ${match.tokensPerPlayer} tokens Home.`
                  : match.result.reason === 'time_expired_draw'
                    ? 'Time expired with tied score, tokens Home, and captures.'
                    : 'Time expired — highest score takes the crown!'}
              </p>
            </div>

            {/* Match Stats Table */}
            <div className="mt-4 space-y-2">
              {match.result.rankings.map((color, rankIdx) => {
                const p = match.players[color]!;
                const isWinner =
                  match.result?.winnerColor === color ||
                  match.result?.tiedColors.includes(color);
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
                        #{rankIdx + 1}
                      </span>
                      <AvatarIcon avatarId={p.avatarId} size={24} />
                      <span className="truncate text-xs font-bold text-white">
                        {p.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 font-mono-tabular text-[11px] font-semibold text-slate-300 shrink-0">
                      <span title="Captures" className="inline-flex items-center gap-0.5 text-rose-300">
                        <Swords className="h-3 w-3" />
                        {p.stats.captures}
                      </span>
                      <span title="6s Rolled" className="inline-flex items-center gap-0.5 text-sky-300">
                        <Flame className="h-3 w-3" />
                        {p.stats.sixesRolled}
                      </span>
                      <span title="Score" className="font-bold text-amber-300 min-w-[40px] text-right">
                        {p.stats.score}pt
                      </span>
                    </div>
                  </div>
                );
              })}
              <p className="text-center text-[10px] text-slate-500">
                Stats shown: Captures · 6s Rolled · Match Score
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
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-700 transition-colors"
              >
                <Home className="h-3.5 w-3.5" />
                Back to Hub
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
