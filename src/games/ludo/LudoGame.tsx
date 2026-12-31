import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  isFirebaseConfigured,
  serverNow,
  TURN_AFK_TIMEOUT_MS,
  type ReactionEmoji,
  type RoomReaction,
  type RoomSeat,
} from '@/core/multiplayer';
import { AvatarIcon, useProfile } from '@/core/profile';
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
  computeQuickRemainingSeconds,
  createMatchState,
  getAutoMoveOption,
  getCurrentPlayerColor,
  getTokenAnchorCoord,
  getValidMoves,
  rollFairDice,
  tickQuickTimer,
} from './engine';
import { LudoBoard, type CaptureBurst } from './LudoBoard';
import { LudoModeSelector } from './LudoModeSelector';
import { MatchmakingScreen } from './MatchmakingScreen';
import { OnlineLobby } from './OnlineLobby';
import { ReactionBar, ReactionBubble } from './ReactionBar';
import { useLudoOnlineRoom } from './useLudoOnlineRoom';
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
  onlineSeat,
  isMe,
  turnTimerRatio,
  turnSecondsLeft,
  activeReaction,
}: {
  player: PlayerState | null;
  color: PlayerColor;
  isActive: boolean;
  tokensPerPlayer: 2 | 4;
  showScore: boolean;
  align: 'left' | 'right';
  onlineSeat?: RoomSeat | null;
  isMe?: boolean;
  turnTimerRatio?: number | null;
  turnSecondsLeft?: number | null;
  activeReaction?: RoomReaction | null;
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

  const showPresenceDot = Boolean(onlineSeat && !onlineSeat.isBot);
  const isOnlineConnected = onlineSeat ? onlineSeat.connected : true;
  const barPct =
    isActive && typeof turnTimerRatio === 'number'
      ? Math.max(0, Math.min(100, turnTimerRatio * 100))
      : null;
  const barColor =
    typeof turnSecondsLeft === 'number' && turnSecondsLeft <= 3
      ? 'bg-rose-400'
      : typeof turnSecondsLeft === 'number' && turnSecondsLeft <= 6
        ? 'bg-amber-400'
        : 'bg-emerald-400';

  return (
    <div
      className={`relative h-11 flex-1 min-w-0 rounded-xl border px-2 flex items-center gap-2 transition-all ${
        align === 'right' ? 'flex-row-reverse text-right' : 'flex-row text-left'
      } ${
        isActive
          ? `${st.border} ${st.activeBg} shadow-md ring-1 ring-white/20`
          : 'border-slate-800/90 bg-[#131C31]/85'
      }`}
    >
      {activeReaction && (
        <ReactionBubble
          emoji={activeReaction.emoji}
          reactionId={activeReaction.id}
          align={align}
        />
      )}

      <div className="relative shrink-0">
        <AvatarIcon avatarId={player.avatarId} size={28} />
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0B1120] ${st.dot}`}
        />
        {showPresenceDot && (
          <span
            title={isOnlineConnected ? 'Online' : 'Disconnected'}
            className={`absolute -top-0.5 -left-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0B1120] ${
              isOnlineConnected ? 'bg-emerald-400' : 'bg-rose-400'
            }`}
          />
        )}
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
            {isMe ? ' (You)' : ''}
          </span>
        </div>

        <div
          className={`mt-0.5 flex items-center gap-1.5 ${
            align === 'right' ? 'justify-end' : 'justify-start'
          }`}
        >
          {/* Home token progress dots */}
          <div
            className="flex items-center gap-0.5"
            aria-label={`${player.stats.tokensHome} of ${tokensPerPlayer} home`}
          >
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
          {isActive && typeof turnSecondsLeft === 'number' && !player.isBot && (
            <span
              className={`font-mono-tabular text-[10px] font-bold ${
                turnSecondsLeft <= 4 ? 'text-rose-300' : 'text-slate-300'
              }`}
            >
              {turnSecondsLeft}s
            </span>
          )}
        </div>
      </div>

      {/* 15-Second AFK Turn Countdown Bar */}
      {barPct !== null && !player.isBot && (
        <div className="pointer-events-none absolute inset-x-1.5 bottom-0.5 h-[3px] overflow-hidden rounded-full bg-slate-900/90">
          <div
            className={`h-full rounded-full transition-[width] duration-150 ${barColor}`}
            style={{ width: `${barPct}%` }}
          />
        </div>
      )}
    </div>
  );
}

export function LudoGame() {
  const { muted, toggleMute } = useSound();
  const { profile } = useProfile();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlRoomCode = searchParams.get('room');

  // Local match state (Play vs. Bots & Pass & Play)
  const [activeConfig, setActiveConfig] = useState<MatchConfig | null>(null);
  const [localMatch, setLocalMatch] = useState<MatchState | null>(null);

  // Rendered online match state (allows smooth dice/hop animation playback before committing final snapshot)
  const [onlineDisplayedMatch, setOnlineDisplayedMatch] = useState<MatchState | null>(null);
  const onlineDisplayedMatchRef = useRef<MatchState | null>(null);
  onlineDisplayedMatchRef.current = onlineDisplayedMatch;

  // Animation states (shared cleanly across local & online modes)
  const [isRolling, setIsRolling] = useState(false);
  const [pendingDiceValue, setPendingDiceValue] = useState<number | null>(null);
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);
  const [animatedProgress, setAnimatedProgress] = useState<Record<string, number>>({});
  const [animatedAnchorByTokenId, setAnimatedAnchorByTokenId] = useState<
    Record<string, { row: number; col: number }>
  >({});
  const [captureReturningTokenIds, setCaptureReturningTokenIds] = useState<string[]>([]);
  const [hoppingTokenId, setHoppingTokenId] = useState<string | null>(null);
  const [yardExitingTokenId, setYardExitingTokenId] = useState<string | null>(null);
  const [hopRevision, setHopRevision] = useState(0);
  const [captureBurst, setCaptureBurst] = useState<CaptureBurst | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'info' | 'warning' | 'success';
  } | null>(null);

  // Server-clock synced countdowns (15s AFK turn timer + Quick 5-Minute timer + Reaction expiry)
  const [clockTickMs, setClockTickMs] = useState<number>(() => serverNow());

  // Responsive zero-scroll square board measurement
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const [boardSizePx, setBoardSizePx] = useState<number>(340);

  // Timers cleanup ref
  const timeoutsRef = useRef<number[]>([]);
  const toastTimerRef = useRef<number | null>(null);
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
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ message, tone });
      toastTimerRef.current = window.setTimeout(() => {
        toastTimerRef.current = null;
        setToast((prev) => (prev?.message === message ? null : prev));
      }, durationMs);
    },
    []
  );

  const handleClearUrlRoomParam = useCallback(() => {
    if (searchParams.has('room')) {
      const next = new URLSearchParams(searchParams);
      next.delete('room');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleOnlineNotice = useCallback(
    (msg: string, tone: 'info' | 'warning' | 'success' = 'info') => {
      showToast(msg, tone, 2000);
    },
    [showToast]
  );

  const online = useLudoOnlineRoom({
    profile,
    urlRoomCode,
    onClearUrlRoomParam: handleClearUrlRoomParam,
    onNotice: handleOnlineNotice,
  });

  const isOnlinePlaying =
    Boolean(online.room) &&
    (online.room?.status === 'playing' || online.room?.status === 'finished');

  const match = isOnlinePlaying ? (onlineDisplayedMatch ?? online.room?.matchState ?? null) : localMatch;
  const matchRef = useRef<MatchState | null>(null);
  matchRef.current = match;

  // Surface online errors in lobby and active gameplay (not just mode selector)
  const hasOnlineRoom = Boolean(online.room);
  useEffect(() => {
    if (!online.error || !hasOnlineRoom) return;
    showToast(online.error, 'warning', 3500);
    online.clearError();
  }, [online.error, hasOnlineRoom, online.clearError, showToast]);

  // Tick server-adjusted clock every 200ms while in an online game
  useEffect(() => {
    if (!isOnlinePlaying) return;
    const id = window.setInterval(() => {
      setClockTickMs(serverNow());
    }, 200);
    return () => window.clearInterval(id);
  }, [isOnlinePlaying]);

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
    return () => {
      clearAllTimeouts();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [clearAllTimeouts]);

  const resetVisualAnimations = useCallback(() => {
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
  }, [clearAllTimeouts]);

  const startLocalMatch = useCallback(
    (config: MatchConfig) => {
      resetVisualAnimations();
      setToast(null);
      setActiveConfig(config);
      setLocalMatch(createMatchState(config));
    },
    [resetVisualAnimations]
  );

  const handlePlayAgain = useCallback(() => {
    soundManager.playClick();
    if (isOnlinePlaying && online.room?.visibility === 'private') {
      void online.triggerPrivateRematch();
      return;
    }
    if (!activeConfig) return;
    startLocalMatch(activeConfig);
  }, [isOnlinePlaying, online, activeConfig, startLocalMatch]);

  const handleExitToModes = useCallback(() => {
    soundManager.playClick();
    resetVisualAnimations();
    if (online.room) {
      setOnlineDisplayedMatch(null);
      void online.leaveActiveRoom();
      return;
    }
    setLocalMatch(null);
  }, [resetVisualAnimations, online]);

  // Execute step-by-step animated move then invoke onComplete
  const runAnimatedMoveChoreography = useCallback(
    (move: MoveOption, sourceTokens: readonly MatchState['tokens'][number][], onComplete: () => void) => {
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

          const startAnchors: Record<string, { row: number; col: number }> = {};
          const yardAnchors: Record<string, { row: number; col: number }> = {};
          for (const capturedId of move.capturesTokenIds) {
            const captured = sourceTokens.find((token) => token.id === capturedId);
            if (!captured) continue;
            startAnchors[capturedId] = dest;
            yardAnchors[capturedId] = getTokenAnchorCoord(captured.color, captured.slotIndex, -1);
          }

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
            onComplete();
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
        onComplete();
        setIsAnimatingMove(false);
      }, finishDelay);
    },
    [schedule, showToast]
  );

  // Sync online RTDB actionSeq stream into smooth local animations across all connected clients
  const lastProcessedSeqRef = useRef<number>(-1);
  const lastOnlineMatchIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!online.room || (online.room.status !== 'playing' && online.room.status !== 'finished')) {
      lastProcessedSeqRef.current = -1;
      lastOnlineMatchIdRef.current = null;
      setOnlineDisplayedMatch(null);
      return;
    }

    const remoteMatch = online.room.matchState;
    if (!remoteMatch) return;

    const remoteSeq = online.room.actionSeq;
    const isFreshMatch = lastOnlineMatchIdRef.current !== remoteMatch.matchId;

    if (isFreshMatch || remoteSeq === 0 || remoteSeq > lastProcessedSeqRef.current + 1) {
      resetVisualAnimations();
      lastOnlineMatchIdRef.current = remoteMatch.matchId;
      lastProcessedSeqRef.current = remoteSeq;
      setOnlineDisplayedMatch(remoteMatch);
      if (remoteMatch.phase === 'finished') {
        soundManager.playWinFanfare();
      }
      return;
    }

    if (remoteSeq <= lastProcessedSeqRef.current) return;

    lastProcessedSeqRef.current = remoteSeq;
    const action = online.room.lastAction;
    if (!action) {
      resetVisualAnimations();
      setOnlineDisplayedMatch(remoteMatch);
      return;
    }

    if (action.autoPlayed) {
      showToast('Auto-played turn', 'warning', 1400);
    }

    if (action.type === 'roll' && action.diceValue !== null) {
      resetVisualAnimations();
      setIsRolling(true);
      soundManager.playDiceRoll();
      setPendingDiceValue(action.diceValue);

      schedule(() => {
        setIsRolling(false);
        setPendingDiceValue(null);
        setOnlineDisplayedMatch(remoteMatch);
        if (remoteMatch.phase === 'no_valid_moves') {
          soundManager.playTurnSkip();
          showToast('No valid moves', 'warning', 1000);
        } else if (remoteMatch.phase === 'three_sixes_forfeit') {
          soundManager.playTurnSkip();
          showToast('Three 6s in a row! Turn forfeited.', 'warning', 1100);
        }
      }, 710);
      return;
    }

    if (action.type === 'move' && action.tokenId && action.actorColor) {
      const prevDisplayed = onlineDisplayedMatchRef.current;
      const moveFromValid = prevDisplayed?.validMoves.find((m) => m.tokenId === action.tokenId);
      const fallbackMove =
        prevDisplayed && action.diceValue !== null
          ? getValidMoves(
              prevDisplayed.tokens,
              action.actorColor as PlayerColor,
              action.diceValue
            ).find((m) => m.tokenId === action.tokenId)
          : undefined;
      const moveToAnimate = moveFromValid ?? fallbackMove;

      if (moveToAnimate && prevDisplayed) {
        resetVisualAnimations();
        runAnimatedMoveChoreography(moveToAnimate, prevDisplayed.tokens, () => {
          setOnlineDisplayedMatch(remoteMatch);
          if (remoteMatch.phase === 'finished') {
            soundManager.playWinFanfare();
          }
        });
        return;
      }
    }

    resetVisualAnimations();
    setOnlineDisplayedMatch(remoteMatch);
    if (remoteMatch.phase === 'finished') {
      soundManager.playWinFanfare();
    }
  }, [
    online.room?.matchState?.matchId,
    online.room?.actionSeq,
    online.room?.status,
    resetVisualAnimations,
    runAnimatedMoveChoreography,
    schedule,
    showToast,
  ]);

  // Local Quick 5-Minute Mode 1-second countdown timer
  useEffect(() => {
    if (isOnlinePlaying || !localMatch || localMatch.speed !== 'quick_5m' || localMatch.phase === 'finished') {
      return;
    }
    const intervalId = window.setInterval(() => {
      setLocalMatch((prev) => {
        if (!prev || prev.phase === 'finished') return prev;
        const next = tickQuickTimer(prev);
        if (next.phase === 'finished') {
          soundManager.playWinFanfare();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [isOnlinePlaying, localMatch?.matchId, localMatch?.speed, localMatch?.phase === 'finished']);

  // Execute local animated move
  const executeLocalAnimatedMove = useCallback(
    (move: MoveOption) => {
      const currentTokens = matchRef.current?.tokens ?? [];
      runAnimatedMoveChoreography(move, currentTokens, () => {
        setLocalMatch((prev) => {
          if (!prev) return prev;
          const next = applyMove(prev, move.tokenId);
          if (next.phase === 'finished') soundManager.playWinFanfare();
          return next;
        });
      });
    },
    [runAnimatedMoveChoreography]
  );

  // Trigger a dice roll (handles both local and online human turns)
  const triggerDiceRoll = useCallback(() => {
    if (!match || match.phase !== 'awaiting_roll' || isRolling || isAnimatingMove) return;

    if (isOnlinePlaying) {
      void online.submitHumanRoll();
      return;
    }

    setIsRolling(true);
    soundManager.playDiceRoll();
    const rolledValue = rollFairDice(match);
    setPendingDiceValue(rolledValue);

    schedule(() => {
      setIsRolling(false);
      setPendingDiceValue(null);
      setLocalMatch((prev) => {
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
  }, [match, isRolling, isAnimatingMove, isOnlinePlaying, online.submitHumanRoll, schedule, showToast]);

  // Local auto-advance after 1s on 'no_valid_moves' or 'three_sixes_forfeit'
  useEffect(() => {
    if (isOnlinePlaying || !localMatch) return;
    if (localMatch.phase !== 'no_valid_moves' && localMatch.phase !== 'three_sixes_forfeit') return;

    const id = schedule(() => {
      setLocalMatch((prev) => (prev ? advanceTurnAfterSkip(prev) : prev));
    }, 1000);

    return () => window.clearTimeout(id);
  }, [isOnlinePlaying, localMatch?.phase, localMatch?.turnNumber, localMatch?.diceValue, schedule]);

  // Smart Auto-Move for local human OR active online human when only 1 distinct legal move exists
  useEffect(() => {
    if (!match || match.phase !== 'awaiting_move' || isAnimatingMove || isRolling) return;
    const currentColor = getCurrentPlayerColor(match);
    const currentPlayer = match.players[currentColor];
    if (!currentPlayer || currentPlayer.isBot) return;

    if (isOnlinePlaying && currentColor !== online.myColor) return;

    const autoMove = getAutoMoveOption(match.validMoves);
    if (!autoMove) return;

    const id = schedule(() => {
      if (isOnlinePlaying) {
        void online.submitHumanMove(autoMove.tokenId);
      } else {
        executeLocalAnimatedMove(autoMove);
      }
    }, 280);

    return () => window.clearTimeout(id);
  }, [
    match,
    isAnimatingMove,
    isRolling,
    isOnlinePlaying,
    online.myColor,
    online.submitHumanMove,
    schedule,
    executeLocalAnimatedMove,
  ]);

  // Local Smart Bot AI Turn Loop (online bots are driven authoritatively by room.hostUid)
  useEffect(() => {
    if (isOnlinePlaying || !localMatch || localMatch.phase === 'finished' || isRolling || isAnimatingMove) {
      return;
    }
    const currentColor = getCurrentPlayerColor(localMatch);
    const currentPlayer = localMatch.players[currentColor];
    if (!currentPlayer?.isBot) return;

    if (localMatch.phase === 'awaiting_roll') {
      const delay = getBotThinkDelayMs();
      const id = schedule(() => {
        triggerDiceRoll();
      }, delay);
      return () => window.clearTimeout(id);
    }

    if (localMatch.phase === 'awaiting_move') {
      const chosen = chooseBotMove(localMatch);
      if (!chosen) return;
      const delay = getBotThinkDelayMs();
      const id = schedule(() => {
        executeLocalAnimatedMove(chosen);
      }, delay);
      return () => window.clearTimeout(id);
    }
  }, [
    isOnlinePlaying,
    localMatch,
    isRolling,
    isAnimatingMove,
    schedule,
    triggerDiceRoll,
    executeLocalAnimatedMove,
  ]);

  const handleSelectToken = useCallback(
    (tokenId: string) => {
      if (!match || match.phase !== 'awaiting_move' || isAnimatingMove || isRolling) return;
      const currentColor = getCurrentPlayerColor(match);
      if (match.players[currentColor]?.isBot) return;
      if (isOnlinePlaying && currentColor !== online.myColor) return;
      const move = match.validMoves.find((m) => m.tokenId === tokenId);
      if (!move) return;

      if (isOnlinePlaying) {
        void online.submitHumanMove(move.tokenId);
      } else {
        executeLocalAnimatedMove(move);
      }
    },
    [match, isAnimatingMove, isRolling, isOnlinePlaying, online.myColor, online.submitHumanMove, executeLocalAnimatedMove]
  );

  // 1. Waiting Screens for Online Rooms (Private Lobby or Public Matchmaking)
  if (online.room && online.room.status === 'waiting' && online.myUid && online.mySeatIndex !== null) {
    return (
      <HubLayout showFooter={false} showAdSlot={true}>
        <Toast message={toast?.message ?? null} tone={toast?.tone ?? 'info'} />
        {online.room.visibility === 'public' ? (
          <MatchmakingScreen
            room={online.room}
            myUid={online.myUid}
            onCancel={() => void online.leaveActiveRoom()}
          />
        ) : (
          <OnlineLobby
            room={online.room}
            myUid={online.myUid}
            mySeatIndex={online.mySeatIndex}
            isConnected={online.isConnected}
            starting={online.starting}
            onLeave={() => void online.leaveActiveRoom()}
            onUpdateNickname={online.updateMyNickname}
            onToggleFillWithBots={online.toggleFillWithBots}
            onKickSeat={online.kickPlayerSeat}
            onStartNow={online.startPrivateMatchNow}
          />
        )}
      </HubLayout>
    );
  }

  // 2. Mode Selector Screen
  if (!match) {
    const initialMode =
      urlRoomCode && !isFirebaseConfigured() ? 'private_room' : 'vs_bots';
    return (
      <HubLayout showFooter={false} showAdSlot={true}>
        <Toast message={toast?.message ?? null} tone={toast?.tone ?? 'info'} />
        <LudoModeSelector
          initialMode={initialMode}
          onStartMatch={startLocalMatch}
          onCreatePrivateRoom={online.createPrivateRoom}
          onJoinPrivateRoom={online.joinPrivateRoom}
          onStartOnlineMatchmaking={online.startOnlineMatchmaking}
          onlineBusy={online.busy}
          onlineError={online.error}
        />
      </HubLayout>
    );
  }

  // 3. Active Gameplay Screen (Local or Real-Time Online)
  const activeColor = getCurrentPlayerColor(match);
  const activePlayer = match.players[activeColor]!;
  const isMyControllableTurn = isOnlinePlaying
    ? !activePlayer.isBot && activeColor === online.myColor
    : !activePlayer.isBot;

  const canHumanRoll =
    isMyControllableTurn && match.phase === 'awaiting_roll' && !isRolling && !isAnimatingMove;
  const canHumanMove =
    isMyControllableTurn && match.phase === 'awaiting_move' && !isRolling && !isAnimatingMove;

  // Map online seats & active reactions (<3.5s old) by color
  const onlineSeatByColor: Partial<Record<PlayerColor, RoomSeat>> = {};
  const activeReactionByColor: Partial<Record<PlayerColor, RoomReaction>> = {};
  if (isOnlinePlaying && online.room) {
    for (const seat of Object.values(online.room.seats)) {
      const c = seat.color as PlayerColor;
      onlineSeatByColor[c] = seat;
      const reaction = online.room.reactions[String(seat.seatIndex)];
      if (reaction && clockTickMs - reaction.sentAtMs < 3500) {
        activeReactionByColor[c] = reaction;
      }
    }
  }

  // 15s AFK countdown ratio for active online human player
  const turnDeadlineMs = isOnlinePlaying ? online.room?.turnDeadlineMs ?? null : null;
  const turnRemainingMs =
    turnDeadlineMs && match.phase !== 'finished'
      ? Math.max(0, turnDeadlineMs - clockTickMs)
      : null;
  const turnTimerRatio =
    turnRemainingMs !== null ? turnRemainingMs / TURN_AFK_TIMEOUT_MS : null;
  const turnSecondsLeft =
    turnRemainingMs !== null ? Math.ceil(turnRemainingMs / 1000) : null;

  // Server-synced Quick 5-Minute timer in online mode
  const displayedRemainingSeconds =
    match.speed === 'quick_5m'
      ? isOnlinePlaying
        ? match.phase === 'finished'
          ? 0
          : computeQuickRemainingSeconds(match.startedAtMs, clockTickMs)
        : match.remainingSeconds
      : null;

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
    if (isOnlinePlaying && !isMyControllableTurn) {
      return match.phase === 'awaiting_roll'
        ? `Waiting for ${activePlayer.name} to roll…`
        : `${activePlayer.name} rolled ${match.diceValue}…`;
    }
    if (match.phase === 'awaiting_move') {
      return `Rolled ${match.diceValue} — tap a glowing token!`;
    }
    return match.consecutiveSixes > 0
      ? `Bonus roll! Tap dice (${match.consecutiveSixes}/2 sixes)`
      : 'Tap the dice to roll';
  })();

  const winnerPlayer = match.result?.winnerColor ? match.players[match.result.winnerColor] : null;
  const canRematchPrivate = isOnlinePlaying && online.room?.visibility === 'private';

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
          {isOnlinePlaying ? 'Leave' : 'Modes'}
        </button>

        <div className="flex items-center gap-1.5">
          {isOnlinePlaying && online.room && (
            <span
              title={online.isConnected ? 'Connected' : 'Reconnecting'}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-tabular text-[10px] font-bold ${
                online.isConnected
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              {online.isConnected ? (
                <Wifi className="h-3 w-3" />
              ) : (
                <WifiOff className="h-3 w-3" />
              )}
              {online.room.visibility === 'private' ? `#${online.room.roomCode}` : 'Online'}
            </span>
          )}

          {match.speed === 'quick_5m' && displayedRemainingSeconds !== null ? (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 font-mono-tabular text-xs font-bold ${
                displayedRemainingSeconds <= 30
                  ? 'border-rose-500/70 bg-rose-500/15 text-rose-300 animate-pulse'
                  : 'border-amber-400/50 bg-amber-400/10 text-amber-300'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {formatClock(displayedRemainingSeconds)}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-0.5 text-[11px] font-bold text-slate-300">
              <Crown className="h-3 w-3 text-emerald-400" />
              Classic Ludo
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!isOnlinePlaying && (
            <button
              type="button"
              onClick={handlePlayAgain}
              title="Restart match"
              aria-label="Restart match"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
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
          onlineSeat={onlineSeatByColor.red}
          isMe={isOnlinePlaying && online.myColor === 'red'}
          turnTimerRatio={activeColor === 'red' ? turnTimerRatio : null}
          turnSecondsLeft={activeColor === 'red' ? turnSecondsLeft : null}
          activeReaction={activeReactionByColor.red}
        />
        <PlayerCornerBadge
          player={match.players.green}
          color="green"
          isActive={activeColor === 'green' && match.phase !== 'finished'}
          tokensPerPlayer={match.tokensPerPlayer}
          showScore={match.speed === 'quick_5m'}
          align="right"
          onlineSeat={onlineSeatByColor.green}
          isMe={isOnlinePlaying && online.myColor === 'green'}
          turnTimerRatio={activeColor === 'green' ? turnTimerRatio : null}
          turnSecondsLeft={activeColor === 'green' ? turnSecondsLeft : null}
          activeReaction={activeReactionByColor.green}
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
          onlineSeat={onlineSeatByColor.blue}
          isMe={isOnlinePlaying && online.myColor === 'blue'}
          turnTimerRatio={activeColor === 'blue' ? turnTimerRatio : null}
          turnSecondsLeft={activeColor === 'blue' ? turnSecondsLeft : null}
          activeReaction={activeReactionByColor.blue}
        />
        <PlayerCornerBadge
          player={match.players.yellow}
          color="yellow"
          isActive={activeColor === 'yellow' && match.phase !== 'finished'}
          tokensPerPlayer={match.tokensPerPlayer}
          showScore={match.speed === 'quick_5m'}
          align="right"
          onlineSeat={onlineSeatByColor.yellow}
          isMe={isOnlinePlaying && online.myColor === 'yellow'}
          turnTimerRatio={activeColor === 'yellow' ? turnTimerRatio : null}
          turnSecondsLeft={activeColor === 'yellow' ? turnSecondsLeft : null}
          activeReaction={activeReactionByColor.yellow}
        />
      </div>

      {/* 4b. Lightweight Floating Emoji Reaction Bar (Online Mode) */}
      {isOnlinePlaying && (
        <div className="mx-auto w-full max-w-[560px] shrink-0 px-2 pb-1 flex justify-center">
          <ReactionBar
            disabled={!online.isConnected}
            onSendReaction={(emoji: ReactionEmoji) => void online.sendReaction(emoji)}
          />
        </div>
      )}

      {/* 5. Tactile Dice & Turn Tray */}
      <div className="mx-auto w-full max-w-[560px] h-[72px] shrink-0 px-2.5 pb-1 flex items-center justify-between gap-3">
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
            <p className="truncate text-[11px] font-medium text-slate-300">{statusPrompt}</p>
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
                      <span className="truncate text-xs font-bold text-white">{p.name}</span>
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
                      <span
                        title="Score"
                        className="font-bold text-amber-300 min-w-[40px] text-right"
                      >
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
              {canRematchPrivate || !isOnlinePlaying ? (
                <button
                  type="button"
                  onClick={handlePlayAgain}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {canRematchPrivate ? 'Rematch' : 'Play Again'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleExitToModes}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-500/20 hover:bg-sky-300 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  New Match
                </button>
              )}
              <Link
                to="/"
                onClick={() => {
                  soundManager.playClick();
                  if (online.room) {
                    void online.leaveActiveRoom();
                  }
                }}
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
