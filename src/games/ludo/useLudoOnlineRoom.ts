import { useCallback, useEffect, useRef, useState } from 'react';
import {
  attemptHostFailover,
  bindRoomPresence,
  clearActiveRoomSession,
  createRoom,
  deleteRoomSafely,
  DISCONNECT_AUTOPLAY_MS,
  ensureAnonymousAuth,
  findOrCreateMatchmakingRoom,
  findSeatByUid,
  FINISHED_ROOM_CLEANUP_MS,
  getOrderedSeats,
  isFirebaseConfigured,
  isValidRoomCode,
  joinRoom,
  kickLobbySeat,
  leaveRoom,
  loadActiveRoomSession,
  normalizeLudoMatchState,
  publishRoomAction,
  rematchPrivateRoom,
  selectNextHostUid,
  sendRoomReaction,
  serverNow,
  startRoomMatch,
  subscribeToRoom,
  updateLobbySeatProfile,
  updateRoomFillWithBots,
  type PlayerProfileInput,
  type ReactionEmoji,
  type RoomRecord,
  type RoomSeat,
} from '@/core/multiplayer';
import { chooseBotMove, getBotThinkDelayMs, pickBotNames } from './botAI';
import {
  advanceTurnAfterSkip,
  applyDiceRoll,
  applyMove,
  computeQuickRemainingSeconds,
  createOnlineMatchState,
  getColorsForMatch,
  getCurrentPlayerColor,
  resolveTimeExpired,
  rollFairDice,
} from './engine';
import type { LudoSpeed, MatchState, OnlineSeatInput, PlayerColor } from './types';

const LUDO_GAME_ID = 'ludo';
const BOT_AVATARS = ['fox', 'comet', 'knight', 'gem', 'bolt', 'star', 'dice'] as const;

function getLudoSeatColors(maxPlayers: 2 | 3 | 4): readonly PlayerColor[] {
  return getColorsForMatch(maxPlayers, 'red');
}

function buildFinalSeatsForStart(
  room: RoomRecord<MatchState>,
  forceBackfillBots: boolean
): { seatsMap: Record<string, RoomSeat>; engineSeats: OnlineSeatInput[] } {
  const ordered = getOrderedSeats(room.seats);
  const humanSeats = ordered.filter((seat) => !seat.isBot && Boolean(seat.uid));
  const shouldBackfill = forceBackfillBots || room.fillWithBots;
  const now = serverNow();

  if (!shouldBackfill) {
    // Only seated humans play; if 2 humans play in a 3P/4P room without bots, place them opposite (Red & Yellow).
    const count = Math.max(2, Math.min(4, humanSeats.length)) as 2 | 3 | 4;
    const colors = getLudoSeatColors(count);
    const seatsMap: Record<string, RoomSeat> = {};
    const engineSeats: OnlineSeatInput[] = [];

    humanSeats.forEach((seat, idx) => {
      const color = colors[idx] ?? 'red';
      const updated: RoomSeat = { ...seat, seatIndex: idx, color };
      seatsMap[String(idx)] = updated;
      engineSeats.push({
        color,
        name: updated.name,
        avatarId: updated.avatarId,
        isBot: false,
      });
    });
    return { seatsMap, engineSeats };
  }

  // Fill every empty slot up to maxPlayers with realistic bots
  const colors = getLudoSeatColors(room.maxPlayers);
  const existingNames = new Set(humanSeats.map((s) => s.name.trim().toLowerCase()));
  const openCount = room.maxPlayers - humanSeats.length;
  const botNames = pickBotNames(openCount + 4).filter((n) => !existingNames.has(n.toLowerCase()));
  let botIdx = 0;

  const seatsMap: Record<string, RoomSeat> = {};
  const engineSeats: OnlineSeatInput[] = [];

  for (let idx = 0; idx < room.maxPlayers; idx++) {
    const color = colors[idx] ?? 'red';
    const existing = room.seats[String(idx)];
    if (existing && !existing.isBot && existing.uid) {
      const seat: RoomSeat = { ...existing, seatIndex: idx, color };
      seatsMap[String(idx)] = seat;
      engineSeats.push({
        color,
        name: seat.name,
        avatarId: seat.avatarId,
        isBot: false,
      });
    } else {
      const botName = botNames[botIdx] ?? `Bot ${botIdx + 1}`;
      const avatarId = BOT_AVATARS[botIdx % BOT_AVATARS.length];
      botIdx += 1;
      const botSeat: RoomSeat = {
        seatIndex: idx,
        color,
        uid: null,
        name: botName,
        avatarId,
        isBot: true,
        connected: true,
        joinedAtMs: now,
        lastSeenMs: now,
        disconnectedAtMs: null,
      };
      seatsMap[String(idx)] = botSeat;
      engineSeats.push({
        color,
        name: botName,
        avatarId,
        isBot: true,
      });
    }
  }

  return { seatsMap, engineSeats };
}

export interface UseLudoOnlineRoomResult {
  room: RoomRecord<MatchState> | null;
  myUid: string | null;
  mySeatIndex: number | null;
  myColor: PlayerColor | null;
  isHost: boolean;
  isConnected: boolean;
  busy: boolean;
  starting: boolean;
  error: string | null;
  clearError: () => void;
  createPrivateRoom: (params: { maxPlayers: 2 | 3 | 4; speed: LudoSpeed }) => Promise<void>;
  joinPrivateRoom: (roomCode: string) => Promise<void>;
  startOnlineMatchmaking: (params: { maxPlayers: 2 | 4; speed: LudoSpeed }) => Promise<void>;
  leaveActiveRoom: () => Promise<void>;
  updateMyNickname: (nextName: string) => Promise<void>;
  toggleFillWithBots: (next: boolean) => Promise<void>;
  kickPlayerSeat: (seatIndex: number) => Promise<void>;
  startPrivateMatchNow: () => Promise<void>;
  submitHumanRoll: () => Promise<void>;
  submitHumanMove: (tokenId: string) => Promise<void>;
  sendReaction: (emoji: ReactionEmoji) => Promise<void>;
  triggerPrivateRematch: () => Promise<void>;
}

export function useLudoOnlineRoom({
  profile,
  urlRoomCode,
  onClearUrlRoomParam,
  onNotice,
}: {
  profile: PlayerProfileInput;
  urlRoomCode: string | null;
  onClearUrlRoomParam: () => void;
  onNotice: (message: string, tone?: 'info' | 'warning' | 'success') => void;
}): UseLudoOnlineRoomResult {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomRecord<MatchState> | null>(null);
  const [myUid, setMyUid] = useState<string | null>(null);
  const [mySeatIndex, setMySeatIndex] = useState<number | null>(null);
  const [isConnected, setIsConnected] = useState(true);
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const roomRef = useRef(room);
  roomRef.current = room;

  const autoJoinAttemptedRef = useRef<string | null>(null);
  const hostActionLockRef = useRef<number>(-1);
  const humanActionInFlightRef = useRef(false);
  const lastMatchIdRef = useRef<string | null>(null);

  useEffect(() => {
    const matchId = room?.matchState?.matchId ?? null;
    if (matchId !== lastMatchIdRef.current) {
      lastMatchIdRef.current = matchId;
      hostActionLockRef.current = -1;
      humanActionInFlightRef.current = false;
    }
  }, [room?.matchState?.matchId]);

  const clearError = useCallback(() => setError(null), []);

  const resetLocalRoomState = useCallback(() => {
    setRoomCode(null);
    setRoom(null);
    setMySeatIndex(null);
    setStarting(false);
    hostActionLockRef.current = -1;
    humanActionInFlightRef.current = false;
    lastMatchIdRef.current = null;
  }, []);

  const joinPrivateRoom = useCallback(
    async (rawCode: string) => {
      if (!isFirebaseConfigured()) {
        setError('Firebase environment variables are not configured.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const uid = await ensureAnonymousAuth();
        setMyUid(uid);
        const joined = await joinRoom<MatchState>(
          {
            roomCode: rawCode,
            expectedGameId: LUDO_GAME_ID,
            uid,
            profile: profileRef.current,
            getSeatColors: getLudoSeatColors,
          },
          normalizeLudoMatchState
        );
        setRoomCode(joined.room.roomCode);
        setRoom(joined.room);
        setMySeatIndex(joined.seatIndex);
        if (joined.rejoined) {
          onNotice(`Reconnected to room ${joined.room.roomCode}`, 'success');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not join room.';
        setError(msg);
        clearActiveRoomSession();
      } finally {
        setBusy(false);
      }
    },
    [onNotice]
  );

  const createPrivateRoom = useCallback(
    async (params: { maxPlayers: 2 | 3 | 4; speed: LudoSpeed }) => {
      if (!isFirebaseConfigured()) {
        setError('Firebase environment variables are not configured.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const uid = await ensureAnonymousAuth();
        setMyUid(uid);
        const created = await createRoom<MatchState>(
          {
            gameId: LUDO_GAME_ID,
            visibility: 'private',
            maxPlayers: params.maxPlayers,
            speed: params.speed,
            hostUid: uid,
            profile: profileRef.current,
            seatColors: getLudoSeatColors(params.maxPlayers),
            fillWithBots: true,
          },
          normalizeLudoMatchState
        );
        setRoomCode(created.room.roomCode);
        setRoom(created.room);
        setMySeatIndex(created.seatIndex);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not create private room.');
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const startOnlineMatchmaking = useCallback(
    async (params: { maxPlayers: 2 | 4; speed: LudoSpeed }) => {
      if (!isFirebaseConfigured()) {
        setError('Firebase environment variables are not configured.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const uid = await ensureAnonymousAuth();
        setMyUid(uid);
        const matched = await findOrCreateMatchmakingRoom<MatchState>(
          {
            gameId: LUDO_GAME_ID,
            speed: params.speed,
            maxPlayers: params.maxPlayers,
            uid,
            profile: profileRef.current,
            getSeatColors: getLudoSeatColors,
          },
          normalizeLudoMatchState
        );
        setRoomCode(matched.room.roomCode);
        setRoom(matched.room);
        setMySeatIndex(matched.seatIndex);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not start matchmaking.');
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const leaveActiveRoom = useCallback(async () => {
    const activeCode = roomCode;
    const uid = myUid;
    onClearUrlRoomParam();
    resetLocalRoomState();
    if (activeCode && uid && isFirebaseConfigured()) {
      await leaveRoom(activeCode, uid).catch(() => {
        // Ignore leave race
      });
    } else {
      clearActiveRoomSession();
    }
  }, [roomCode, myUid, onClearUrlRoomParam, resetLocalRoomState]);

  // Auto-join from ?room=XXXXXX invite link OR reconnect from sessionStorage on page refresh
  useEffect(() => {
    if (!isFirebaseConfigured() || roomCode) return;

    if (urlRoomCode && isValidRoomCode(urlRoomCode)) {
      const key = `url:${urlRoomCode}`;
      if (autoJoinAttemptedRef.current === key) return;
      autoJoinAttemptedRef.current = key;
      void joinPrivateRoom(urlRoomCode);
      return;
    }

    const stored = loadActiveRoomSession(LUDO_GAME_ID);
    if (stored) {
      const key = `session:${stored.roomCode}`;
      if (autoJoinAttemptedRef.current === key) return;
      autoJoinAttemptedRef.current = key;
      void joinPrivateRoom(stored.roomCode);
    }
  }, [urlRoomCode, roomCode, joinPrivateRoom]);

  // Live RTDB room subscription
  useEffect(() => {
    if (!roomCode || !isFirebaseConfigured()) return;

    const unsubscribe = subscribeToRoom<MatchState>(
      roomCode,
      (nextRoom) => {
        if (!nextRoom) {
          clearActiveRoomSession();
          onNotice('Room closed.', 'info');
          onClearUrlRoomParam();
          resetLocalRoomState();
          return;
        }

        // Check if I was kicked while waiting
        if (myUid && !findSeatByUid(nextRoom.seats, myUid)) {
          clearActiveRoomSession();
          onNotice('You were removed from the room.', 'warning');
          onClearUrlRoomParam();
          resetLocalRoomState();
          return;
        }

        if (myUid) {
          const seat = findSeatByUid(nextRoom.seats, myUid);
          if (seat && seat.seatIndex !== mySeatIndex) {
            setMySeatIndex(seat.seatIndex);
          }
        }

        setRoom(nextRoom);
      },
      normalizeLudoMatchState,
      () => {
        setError('Connection lost while syncing room.');
      }
    );

    return () => unsubscribe();
  }, [roomCode, myUid, mySeatIndex, onNotice, onClearUrlRoomParam, resetLocalRoomState]);

  // Presence binding (.info/connected + onDisconnect)
  useEffect(() => {
    if (!roomCode || mySeatIndex === null || !isFirebaseConfigured()) return;
    return bindRoomPresence(roomCode, mySeatIndex, setIsConnected);
  }, [roomCode, mySeatIndex]);

  // Automatic Host Failover when current hostUid is disconnected
  useEffect(() => {
    if (!room || !myUid) return;
    const candidate = selectNextHostUid(room);
    if (!candidate || candidate === room.hostUid) return;
    if (candidate !== myUid) return;

    const timer = window.setTimeout(() => {
      void attemptHostFailover(room.roomCode);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [room, myUid]);

  const isHost = Boolean(room && myUid && room.hostUid === myUid);
  const mySeat = room && myUid ? findSeatByUid(room.seats, myUid) : null;
  const myColor = (mySeat?.color as PlayerColor | undefined) ?? null;

  // Start private match (host only)
  const startPrivateMatchNow = useCallback(async () => {
    const current = roomRef.current;
    if (!current || !myUid || current.hostUid !== myUid || current.status !== 'waiting') {
      console.warn('[startPrivateMatchNow] skipped:', {
        hasRoom: Boolean(current),
        hasUid: Boolean(myUid),
        isHost: Boolean(current && myUid && current.hostUid === myUid),
        status: current?.status,
      });
      return;
    }
    setStarting(true);
    setError(null);
    try {
      const { seatsMap, engineSeats } = buildFinalSeatsForStart(current, false);
      const initialMatch = createOnlineMatchState(
        {
          mode: 'private_room',
          speed: (current.speed === 'quick_5m' ? 'quick_5m' : 'classic') as LudoSpeed,
          seats: engineSeats,
          matchId: `ludo-${current.roomCode}-${serverNow()}`,
        },
        serverNow()
      );
      const started = await startRoomMatch(current.roomCode, seatsMap, initialMatch);
      if (!started) {
        const msg = 'Could not start the match because the room is no longer waiting.';
        console.warn('[startPrivateMatchNow]', msg);
        setError(msg);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to start the match.';
      console.error('[startPrivateMatchNow] error:', err);
      setError(msg);
    } finally {
      setStarting(false);
    }
  }, [myUid]);

  const waitingHumanCount =
    room?.status === 'waiting'
      ? getOrderedSeats(room.seats).filter((s) => !s.isBot && Boolean(s.uid)).length
      : 0;

  // Public Matchmaking auto-start (immediate when full, or bot backfill at 10s server deadline)
  useEffect(() => {
    const currentRoom = roomRef.current;
    if (!currentRoom || !isHost || currentRoom.visibility !== 'public' || currentRoom.status !== 'waiting') {
      return;
    }

    const triggerStart = async () => {
      const latest = roomRef.current;
      if (!latest || latest.status !== 'waiting' || latest.hostUid !== myUid) return;
      try {
        const { seatsMap, engineSeats } = buildFinalSeatsForStart(latest, true);
        const initialMatch = createOnlineMatchState(
          {
            mode: 'online_match',
            speed: (latest.speed === 'quick_5m' ? 'quick_5m' : 'classic') as LudoSpeed,
            seats: engineSeats,
            matchId: `ludo-${latest.roomCode}-${serverNow()}`,
          },
          serverNow()
        );
        await startRoomMatch(latest.roomCode, seatsMap, initialMatch);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to start matchmaking match.';
        console.error('[matchmakingAutoStart] error:', err);
        setError(msg);
      }
    };

    if (waitingHumanCount >= currentRoom.maxPlayers) {
      void triggerStart();
      return;
    }

    const deadline = currentRoom.matchmakingDeadlineMs;
    if (!deadline) return;
    const delayMs = Math.max(0, deadline - serverNow());
    const id = window.setTimeout(() => {
      void triggerStart();
    }, delayMs);

    return () => window.clearTimeout(id);
  }, [
    room?.roomCode,
    room?.status,
    room?.visibility,
    room?.matchmakingDeadlineMs,
    room?.maxPlayers,
    waitingHumanCount,
    isHost,
    myUid,
  ]);

  const activeTurnColor =
    room?.status === 'playing' && room.matchState
      ? getCurrentPlayerColor(room.matchState)
      : null;
  const activeTurnSeat =
    room && activeTurnColor
      ? (Object.values(room.seats).find((s) => s.color === activeTurnColor) ?? null)
      : null;
  const activeSeatIsBot = Boolean(activeTurnSeat?.isBot);
  const activeSeatConnected = activeTurnSeat ? Boolean(activeTurnSeat.connected) : true;
  const activeSeatDisconnectedAtMs = activeTurnSeat?.disconnectedAtMs ?? null;

  // Host Authority: auto-skip phases, bot turns, 45s AFK & >6s disconnect auto-play
  useEffect(() => {
    const currentRoom = roomRef.current;
    if (!currentRoom || !myUid || currentRoom.status !== 'playing' || !currentRoom.matchState) {
      return;
    }
    const match = currentRoom.matchState;
    if (match.phase === 'finished') return;

    const isSkipPhase =
      match.phase === 'no_valid_moves' || match.phase === 'three_sixes_forfeit';
    if (!isHost && !isSkipPhase) return;

    const seq = currentRoom.actionSeq;
    const roomCodeForTurn = currentRoom.roomCode;
    const activeColor = getCurrentPlayerColor(match);
    const activeSeat =
      Object.values(currentRoom.seats).find((s) => s.color === activeColor) ?? null;
    let disposed = false;
    let retryTimer: number | null = null;

    const runTurnAction = (
      action: {
        type: 'roll' | 'move' | 'skip' | 'time_expired';
        actorUid: string | null;
        actorColor: PlayerColor | null;
        diceValue: number | null;
        tokenId: string | null;
        autoPlayed: boolean;
      },
      nextMatch: MatchState,
      attempt = 0
    ) => {
      if (disposed || hostActionLockRef.current === seq) return;
      hostActionLockRef.current = seq;
      void publishRoomAction(roomCodeForTurn, seq, action, nextMatch)
        .then((committed) => {
          if (!committed && hostActionLockRef.current === seq) {
            console.warn('[turnAction] did not commit:', { seq, type: action.type, isHost });
            hostActionLockRef.current = -1;
          }
        })
        .catch((err) => {
          console.error('[turnAction] failed:', { seq, type: action.type, isHost, attempt, err });
          setError(err instanceof Error ? err.message : 'Failed to sync turn.');
          if (hostActionLockRef.current === seq) {
            hostActionLockRef.current = -1;
          }
          if (!disposed && attempt < 4 && roomRef.current?.actionSeq === seq) {
            retryTimer = window.setTimeout(() => {
              runTurnAction(action, nextMatch, attempt + 1);
            }, 1500);
          }
        });
    };

    const cleanupTimers = (timerId: number) => {
      return () => {
        disposed = true;
        window.clearTimeout(timerId);
        if (retryTimer !== null) {
          window.clearTimeout(retryTimer);
        }
      };
    };

    // 1. Auto-advance after no_valid_moves or three_sixes_forfeit.
    // Host advances at 1.65s; non-host runs a backup skip at 5s so a stalled/reconnecting host won't freeze both players.
    if (isSkipPhase) {
      const delayMs = isHost ? 1650 : 5000;
      const id = window.setTimeout(() => {
        const latest = roomRef.current;
        if (!latest || latest.status !== 'playing' || !latest.matchState) return;
        if (latest.actionSeq !== seq) return;
        try {
          const nextMatch = advanceTurnAfterSkip(latest.matchState);
          if (
            nextMatch.phase === latest.matchState.phase &&
            nextMatch.currentTurnIndex === latest.matchState.currentTurnIndex
          ) {
            console.error('[turnAction] advanceTurnAfterSkip did not advance turn or phase:', {
              seq,
              phase: latest.matchState.phase,
              currentTurnIndex: latest.matchState.currentTurnIndex,
            });
          }
          runTurnAction(
            {
              type: 'skip',
              actorUid: myUid,
              actorColor: activeColor,
              diceValue: null,
              tokenId: null,
              autoPlayed: !isHost,
            },
            nextMatch
          );
        } catch (err) {
          console.error('[turnAction] advanceTurnAfterSkip threw:', err);
          setError(err instanceof Error ? err.message : 'Failed to pass turn.');
        }
      }, delayMs);
      return cleanupTimers(id);
    }

    // 2. Bot turn driven by current hostUid
    if (activeSeat?.isBot) {
      const delay =
        match.phase === 'awaiting_roll'
          ? getBotThinkDelayMs()
          : 900 + Math.round(Math.random() * 450);
      const id = window.setTimeout(() => {
        const latest = roomRef.current;
        if (!latest || latest.status !== 'playing' || !latest.matchState) return;
        if (latest.actionSeq !== seq) return;
        const latestMatch = latest.matchState;
        try {
          if (latestMatch.phase === 'awaiting_roll') {
            const rolled = rollFairDice(latestMatch);
            const nextMatch = applyDiceRoll(latestMatch, rolled);
            runTurnAction(
              {
                type: 'roll',
                actorUid: null,
                actorColor: activeColor,
                diceValue: rolled,
                tokenId: null,
                autoPlayed: false,
              },
              nextMatch
            );
          } else if (latestMatch.phase === 'awaiting_move') {
            const chosen = chooseBotMove(latestMatch);
            if (!chosen) return;
            const nextMatch = applyMove(latestMatch, chosen.tokenId);
            runTurnAction(
              {
                type: 'move',
                actorUid: null,
                actorColor: activeColor,
                diceValue: latestMatch.diceValue,
                tokenId: chosen.tokenId,
                autoPlayed: false,
              },
              nextMatch
            );
          }
        } catch (err) {
          console.error('[turnAction] bot turn threw:', err);
          setError(err instanceof Error ? err.message : 'Bot turn failed.');
        }
      }, delay);
      return cleanupTimers(id);
    }

    // 3. Human 45s AFK timeout OR >6s disconnect auto-play
    const baseDeadline = currentRoom.turnDeadlineMs ?? serverNow() + 45_000;
    let effectiveDeadline = baseDeadline;
    if (activeSeat && !activeSeat.connected && activeSeat.disconnectedAtMs !== null) {
      effectiveDeadline = Math.min(baseDeadline, activeSeat.disconnectedAtMs + DISCONNECT_AUTOPLAY_MS);
    }

    const waitMs = Math.max(200, effectiveDeadline - serverNow());
    const id = window.setTimeout(() => {
      const latest = roomRef.current;
      if (!latest || latest.status !== 'playing' || !latest.matchState) return;
      if (latest.actionSeq !== seq) return;
      const latestMatch = latest.matchState;
      try {
        if (latestMatch.phase === 'awaiting_roll') {
          const rolled = rollFairDice(latestMatch);
          const nextMatch = applyDiceRoll(latestMatch, rolled);
          runTurnAction(
            {
              type: 'roll',
              actorUid: activeSeat?.uid ?? null,
              actorColor: activeColor,
              diceValue: rolled,
              tokenId: null,
              autoPlayed: true,
            },
            nextMatch
          );
        } else if (latestMatch.phase === 'awaiting_move') {
          const chosen = chooseBotMove(latestMatch);
          if (!chosen) return;
          const nextMatch = applyMove(latestMatch, chosen.tokenId);
          runTurnAction(
            {
              type: 'move',
              actorUid: activeSeat?.uid ?? null,
              actorColor: activeColor,
              diceValue: latestMatch.diceValue,
              tokenId: chosen.tokenId,
              autoPlayed: true,
            },
            nextMatch
          );
        }
      } catch (err) {
        console.error('[turnAction] AFK/disconnect auto-play threw:', err);
        setError(err instanceof Error ? err.message : 'Auto-play failed.');
      }
    }, waitMs);

    return cleanupTimers(id);
  }, [
    room?.roomCode,
    room?.matchState?.matchId,
    room?.status,
    room?.actionSeq,
    room?.matchState?.phase,
    room?.turnDeadlineMs,
    isHost,
    myUid,
    activeSeatIsBot,
    activeSeatConnected,
    activeSeatDisconnectedAtMs,
  ]);

  // Host Authority: Quick 5-Minute Mode server-clock expiration
  useEffect(() => {
    if (!room || !isHost || room.status !== 'playing' || !room.matchState) return;
    const match = room.matchState;
    if (match.speed !== 'quick_5m' || match.phase === 'finished') return;

    const remaining = computeQuickRemainingSeconds(match.startedAtMs, serverNow());
    const id = window.setTimeout(() => {
      const latest = roomRef.current;
      if (!latest || latest.status !== 'playing' || !latest.matchState) return;
      if (latest.matchState.phase === 'finished') return;
      const resolved = resolveTimeExpired(latest.matchState);
      void publishRoomAction(
        latest.roomCode,
        latest.actionSeq,
        {
          type: 'time_expired',
          actorUid: myUid,
          actorColor: null,
          diceValue: null,
          tokenId: null,
          autoPlayed: false,
        },
        resolved
      ).catch((err) => {
        console.error('[quickModeExpire] failed:', err);
        setError(err instanceof Error ? err.message : 'Failed to end timed match.');
      });
    }, Math.max(250, remaining * 1000 + 250));

    return () => window.clearTimeout(id);
  }, [room?.roomCode, room?.status, room?.matchState?.startedAtMs, room?.matchState?.phase, isHost, myUid]);

  // Free-Tier Room Auto-Cleanup: delete finished room 60 seconds after completion
  useEffect(() => {
    if (!room || !isHost || room.status !== 'finished' || !room.finishedAtMs) return;
    const remainingMs = Math.max(500, room.finishedAtMs + FINISHED_ROOM_CLEANUP_MS - serverNow());
    const id = window.setTimeout(() => {
      const latest = roomRef.current;
      if (!latest || latest.status !== 'finished') return;
      void deleteRoomSafely(latest.roomCode, {
        gameId: latest.gameId,
        queueBucket: latest.queueBucket,
      });
    }, remainingMs);

    return () => window.clearTimeout(id);
  }, [room?.roomCode, room?.status, room?.finishedAtMs, isHost]);

  const submitHumanRoll = useCallback(async () => {
    if (humanActionInFlightRef.current) return;
    const current = roomRef.current;
    if (!current || !myUid || !myColor || current.status !== 'playing' || !current.matchState) {
      return;
    }
    const match = current.matchState;
    if (match.phase !== 'awaiting_roll' || getCurrentPlayerColor(match) !== myColor) return;

    humanActionInFlightRef.current = true;
    try {
      const rolled = rollFairDice(match);
      const nextMatch = applyDiceRoll(match, rolled);
      await publishRoomAction(
        current.roomCode,
        current.actionSeq,
        {
          type: 'roll',
          actorUid: myUid,
          actorColor: myColor,
          diceValue: rolled,
          tokenId: null,
          autoPlayed: false,
        },
        nextMatch
      );
    } catch (err) {
      console.error('[submitHumanRoll] failed:', err);
      setError(err instanceof Error ? err.message : 'Could not roll dice. Please try again.');
    } finally {
      humanActionInFlightRef.current = false;
    }
  }, [myUid, myColor]);

  const submitHumanMove = useCallback(
    async (tokenId: string) => {
      if (humanActionInFlightRef.current) return;
      const current = roomRef.current;
      if (!current || !myUid || !myColor || current.status !== 'playing' || !current.matchState) {
        return;
      }
      const match = current.matchState;
      if (match.phase !== 'awaiting_move' || getCurrentPlayerColor(match) !== myColor) return;
      if (!match.validMoves.some((m) => m.tokenId === tokenId)) return;

      humanActionInFlightRef.current = true;
      try {
        const nextMatch = applyMove(match, tokenId);
        await publishRoomAction(
          current.roomCode,
          current.actionSeq,
          {
            type: 'move',
            actorUid: myUid,
            actorColor: myColor,
            diceValue: match.diceValue,
            tokenId,
            autoPlayed: false,
          },
          nextMatch
        );
      } catch (err) {
        console.error('[submitHumanMove] failed:', err);
        setError(err instanceof Error ? err.message : 'Could not move token. Please try again.');
      } finally {
        humanActionInFlightRef.current = false;
      }
    },
    [myUid, myColor]
  );

  const updateMyNickname = useCallback(
    async (nextName: string) => {
      if (!roomCode || mySeatIndex === null) return;
      await updateLobbySeatProfile(roomCode, mySeatIndex, {
        nickname: nextName,
        avatarId: profileRef.current.avatarId,
      });
    },
    [roomCode, mySeatIndex]
  );

  const toggleFillWithBots = useCallback(
    async (next: boolean) => {
      if (!roomCode || !isHost) return;
      await updateRoomFillWithBots(roomCode, next);
    },
    [roomCode, isHost]
  );

  const kickPlayerSeat = useCallback(
    async (seatIndex: number) => {
      if (!roomCode || !myUid || !isHost) return;
      await kickLobbySeat(roomCode, myUid, seatIndex);
    },
    [roomCode, myUid, isHost]
  );

  const sendReaction = useCallback(
    async (emoji: ReactionEmoji) => {
      if (!roomCode || mySeatIndex === null || !myUid) return;
      await sendRoomReaction(roomCode, mySeatIndex, myUid, emoji);
    },
    [roomCode, mySeatIndex, myUid]
  );

  const triggerPrivateRematch = useCallback(async () => {
    const current = roomRef.current;
    if (!current || current.visibility !== 'private') return;
    const orderedSeats = getOrderedSeats(current.seats);
    const engineSeats: OnlineSeatInput[] = orderedSeats.map((seat) => ({
      color: seat.color as PlayerColor,
      name: seat.name,
      avatarId: seat.avatarId,
      isBot: seat.isBot,
    }));
    const freshMatch = createOnlineMatchState(
      {
        mode: 'private_room',
        speed: (current.speed === 'quick_5m' ? 'quick_5m' : 'classic') as LudoSpeed,
        seats: engineSeats,
        matchId: `ludo-${current.roomCode}-${serverNow()}`,
      },
      serverNow()
    );
    hostActionLockRef.current = -1;
    humanActionInFlightRef.current = false;
    try {
      await rematchPrivateRoom(current.roomCode, current.seats, freshMatch);
    } catch (err) {
      console.error('[triggerPrivateRematch] failed:', err);
      setError(err instanceof Error ? err.message : 'Could not start rematch.');
    }
  }, []);

  return {
    room,
    myUid,
    mySeatIndex,
    myColor,
    isHost,
    isConnected,
    busy,
    starting,
    error,
    clearError,
    createPrivateRoom,
    joinPrivateRoom,
    startOnlineMatchmaking,
    leaveActiveRoom,
    updateMyNickname,
    toggleFillWithBots,
    kickPlayerSeat,
    startPrivateMatchNow,
    submitHumanRoll,
    submitHumanMove,
    sendReaction,
    triggerPrivateRematch,
  };
}
