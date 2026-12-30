import type { MatchState, MoveOption, PlayerColor, PlayerState, TokenState } from '@/games/ludo/types';
import {
  REACTION_EMOJIS,
  type ReactionEmoji,
  type RoomAction,
  type RoomReaction,
  type RoomRecord,
  type RoomSeat,
} from './types';

export const STALE_ROOM_TTL_MS = 30 * 60 * 1000;
export const FINISHED_ROOM_CLEANUP_MS = 60 * 1000;
export const TURN_AFK_TIMEOUT_MS = 45 * 1000;
export const DISCONNECT_AUTOPLAY_MS = 6 * 1000;
export const MATCHMAKING_COUNTDOWN_MS = 10 * 1000;
export const REACTION_COOLDOWN_MS = 2 * 1000;

export function sanitizeRoomCode(input: string): string {
  return input.replace(/\D/g, '').slice(0, 6);
}

export function isValidRoomCode(code: string): boolean {
  return /^[0-9]{6}$/.test(code);
}

/** Uniform 6-digit numeric room code (100000..999999). */
export function generateSixDigitRoomCode(rng?: () => number): string {
  if (rng) {
    const unit = Math.max(0, Math.min(1 - Number.EPSILON, rng()));
    return String(100000 + Math.floor(unit * 900000));
  }
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    try {
      const sample = new Uint32Array(1);
      const span = 900000;
      const limit = Math.floor(0x1_0000_0000 / span) * span;
      let val: number;
      do {
        cryptoApi.getRandomValues(sample);
        val = sample[0];
      } while (val >= limit);
      return String(100000 + (val % span));
    } catch {
      // Fallback below
    }
  }
  return String(100000 + Math.floor(Math.random() * 900000));
}

export function isRoomStale(updatedAtMs: number, nowMs: number): boolean {
  return nowMs - updatedAtMs >= STALE_ROOM_TTL_MS;
}

function asArray<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val.filter((item): item is T => item !== undefined && item !== null);
  if (val && typeof val === 'object') {
    return Object.keys(val as Record<string, T>)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => (val as Record<string, T>)[k])
      .filter((item): item is T => item !== undefined && item !== null);
  }
  return [];
}

function normalizeSeat(raw: unknown, fallbackIndex: number): RoomSeat | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const seatIndex = typeof obj.seatIndex === 'number' ? obj.seatIndex : fallbackIndex;
  const color = typeof obj.color === 'string' ? obj.color : 'red';
  return {
    seatIndex,
    color,
    uid: typeof obj.uid === 'string' ? obj.uid : null,
    name: typeof obj.name === 'string' ? obj.name : `Player ${seatIndex + 1}`,
    avatarId: typeof obj.avatarId === 'string' ? obj.avatarId : 'crown',
    isBot: Boolean(obj.isBot),
    connected: Boolean(obj.connected),
    joinedAtMs: typeof obj.joinedAtMs === 'number' ? obj.joinedAtMs : 0,
    lastSeenMs: typeof obj.lastSeenMs === 'number' ? obj.lastSeenMs : 0,
    disconnectedAtMs: typeof obj.disconnectedAtMs === 'number' ? obj.disconnectedAtMs : null,
  };
}

function normalizeAction(raw: unknown): RoomAction | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.seq !== 'number' || typeof obj.type !== 'string') return null;
  return {
    seq: obj.seq,
    type: obj.type as RoomAction['type'],
    actorUid: typeof obj.actorUid === 'string' ? obj.actorUid : null,
    actorColor: typeof obj.actorColor === 'string' ? obj.actorColor : null,
    diceValue: typeof obj.diceValue === 'number' ? obj.diceValue : null,
    tokenId: typeof obj.tokenId === 'string' ? obj.tokenId : null,
    autoPlayed: Boolean(obj.autoPlayed),
    createdAtMs: typeof obj.createdAtMs === 'number' ? obj.createdAtMs : 0,
  };
}

function normalizeReaction(raw: unknown): RoomReaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.emoji !== 'string' ||
    !REACTION_EMOJIS.includes(obj.emoji as ReactionEmoji) ||
    typeof obj.senderUid !== 'string'
  ) {
    return null;
  }
  return {
    emoji: obj.emoji as ReactionEmoji,
    senderUid: obj.senderUid,
    sentAtMs: typeof obj.sentAtMs === 'number' ? obj.sentAtMs : 0,
    id: typeof obj.id === 'number' ? obj.id : 0,
  };
}

/**
 * Restores null fields and empty arrays that Firebase RTDB strips when persisting JSON.
 */
export function normalizeLudoMatchState(raw: unknown): MatchState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.matchId !== 'string') return null;

  const rawPlayers = (obj.players && typeof obj.players === 'object'
    ? obj.players
    : {}) as Record<string, unknown>;

  const normalizePlayer = (color: PlayerColor): PlayerState | null => {
    const p = rawPlayers[color];
    if (!p || typeof p !== 'object') return null;
    const po = p as Record<string, unknown>;
    const stats = (po.stats && typeof po.stats === 'object' ? po.stats : {}) as Record<string, unknown>;
    return {
      color,
      name: typeof po.name === 'string' ? po.name : color,
      avatarId: typeof po.avatarId === 'string' ? po.avatarId : 'crown',
      isBot: Boolean(po.isBot),
      turnsWithoutSix: typeof po.turnsWithoutSix === 'number' ? po.turnsWithoutSix : 0,
      stats: {
        captures: typeof stats.captures === 'number' ? stats.captures : 0,
        sixesRolled: typeof stats.sixesRolled === 'number' ? stats.sixesRolled : 0,
        tilesMoved: typeof stats.tilesMoved === 'number' ? stats.tilesMoved : 0,
        tokensHome: typeof stats.tokensHome === 'number' ? stats.tokensHome : 0,
        score: typeof stats.score === 'number' ? stats.score : 0,
      },
    };
  };

  const validMoves: MoveOption[] = asArray<Record<string, unknown>>(obj.validMoves).map((m) => ({
    tokenId: String(m.tokenId ?? ''),
    color: (m.color as PlayerColor) ?? 'red',
    fromProgress: typeof m.fromProgress === 'number' ? m.fromProgress : -1,
    toProgress: typeof m.toProgress === 'number' ? m.toProgress : 0,
    steps: typeof m.steps === 'number' ? m.steps : 1,
    capturesTokenIds: asArray<string>(m.capturesTokenIds),
    reachesHome: Boolean(m.reachesHome),
    unlocksFromYard: Boolean(m.unlocksFromYard),
    landsOnSafeTile: Boolean(m.landsOnSafeTile),
    landsOnStarTile: Boolean(m.landsOnStarTile),
    pathProgress: asArray<number>(m.pathProgress),
  }));

  const tokens: TokenState[] = asArray<Record<string, unknown>>(obj.tokens).map((t) => ({
    id: String(t.id ?? ''),
    color: (t.color as PlayerColor) ?? 'red',
    slotIndex: typeof t.slotIndex === 'number' ? t.slotIndex : 0,
    progress: typeof t.progress === 'number' ? t.progress : -1,
  }));

  const rawEvent = (obj.lastEvent && typeof obj.lastEvent === 'object'
    ? obj.lastEvent
    : {}) as Record<string, unknown>;

  const rawResult =
    obj.result && typeof obj.result === 'object'
      ? (obj.result as Record<string, unknown>)
      : null;

  return {
    matchId: obj.matchId,
    mode: (obj.mode as MatchState['mode']) ?? 'private_room',
    speed: (obj.speed as MatchState['speed']) ?? 'classic',
    tokensPerPlayer: obj.tokensPerPlayer === 2 ? 2 : 4,
    turnOrder: asArray<PlayerColor>(obj.turnOrder),
    currentTurnIndex: typeof obj.currentTurnIndex === 'number' ? obj.currentTurnIndex : 0,
    phase: (obj.phase as MatchState['phase']) ?? 'awaiting_roll',
    lastDiceValue: typeof obj.lastDiceValue === 'number' ? obj.lastDiceValue : 1,
    diceValue: typeof obj.diceValue === 'number' ? obj.diceValue : null,
    consecutiveSixes: typeof obj.consecutiveSixes === 'number' ? obj.consecutiveSixes : 0,
    validMoves,
    players: {
      red: normalizePlayer('red'),
      green: normalizePlayer('green'),
      yellow: normalizePlayer('yellow'),
      blue: normalizePlayer('blue'),
    },
    tokens,
    remainingSeconds: typeof obj.remainingSeconds === 'number' ? obj.remainingSeconds : null,
    startedAtMs: typeof obj.startedAtMs === 'number' ? obj.startedAtMs : 0,
    turnNumber: typeof obj.turnNumber === 'number' ? obj.turnNumber : 1,
    lastEvent: {
      type: (rawEvent.type as MatchState['lastEvent']['type']) ?? 'match_started',
      actorColor: typeof rawEvent.actorColor === 'string' ? (rawEvent.actorColor as PlayerColor) : null,
      diceValue: typeof rawEvent.diceValue === 'number' ? rawEvent.diceValue : null,
      tokenId: typeof rawEvent.tokenId === 'string' ? rawEvent.tokenId : null,
      capturedTokenIds: asArray<string>(rawEvent.capturedTokenIds),
      message: typeof rawEvent.message === 'string' ? rawEvent.message : '',
    },
    result: rawResult
      ? {
          winnerColor:
            typeof rawResult.winnerColor === 'string'
              ? (rawResult.winnerColor as PlayerColor)
              : null,
          isDraw: Boolean(rawResult.isDraw),
          tiedColors: asArray<PlayerColor>(rawResult.tiedColors),
          reason: (rawResult.reason as NonNullable<MatchState['result']>['reason']) ?? 'all_tokens_home',
          rankings: asArray<PlayerColor>(rawResult.rankings),
        }
      : null,
  };
}

export function normalizeRoomRecord<TMatchState = unknown>(
  raw: unknown,
  normalizeMatchState?: (rawMatch: unknown) => TMatchState | null
): RoomRecord<TMatchState> | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.roomCode !== 'string' || typeof obj.gameId !== 'string') return null;

  const seats: Record<string, RoomSeat> = {};
  if (obj.seats && typeof obj.seats === 'object') {
    for (const [key, value] of Object.entries(obj.seats as Record<string, unknown>)) {
      const normalized = normalizeSeat(value, Number(key));
      if (normalized) {
        seats[String(normalized.seatIndex)] = normalized;
      }
    }
  }

  const members: Record<string, true> = {};
  if (obj.members && typeof obj.members === 'object') {
    for (const [uid, flag] of Object.entries(obj.members as Record<string, unknown>)) {
      if (flag === true) members[uid] = true;
    }
  }

  const reactions: Record<string, RoomReaction> = {};
  if (obj.reactions && typeof obj.reactions === 'object') {
    for (const [key, value] of Object.entries(obj.reactions as Record<string, unknown>)) {
      const normalized = normalizeReaction(value);
      if (normalized) reactions[key] = normalized;
    }
  }

  const maxPlayers = obj.maxPlayers === 2 || obj.maxPlayers === 3 || obj.maxPlayers === 4 ? obj.maxPlayers : 4;

  return {
    roomCode: obj.roomCode,
    gameId: obj.gameId,
    visibility: obj.visibility === 'public' ? 'public' : 'private',
    queueBucket: typeof obj.queueBucket === 'string' ? obj.queueBucket : null,
    status: obj.status === 'playing' || obj.status === 'finished' ? obj.status : 'waiting',
    hostUid: typeof obj.hostUid === 'string' ? obj.hostUid : '',
    maxPlayers,
    speed: typeof obj.speed === 'string' ? obj.speed : 'classic',
    fillWithBots: obj.fillWithBots !== false,
    createdAtMs: typeof obj.createdAtMs === 'number' ? obj.createdAtMs : 0,
    updatedAtMs: typeof obj.updatedAtMs === 'number' ? obj.updatedAtMs : 0,
    startedAtMs: typeof obj.startedAtMs === 'number' ? obj.startedAtMs : null,
    finishedAtMs: typeof obj.finishedAtMs === 'number' ? obj.finishedAtMs : null,
    matchmakingDeadlineMs:
      typeof obj.matchmakingDeadlineMs === 'number' ? obj.matchmakingDeadlineMs : null,
    turnDeadlineMs: typeof obj.turnDeadlineMs === 'number' ? obj.turnDeadlineMs : null,
    actionSeq: typeof obj.actionSeq === 'number' ? obj.actionSeq : 0,
    lastAction: normalizeAction(obj.lastAction),
    members,
    seats,
    reactions,
    matchState: normalizeMatchState
      ? normalizeMatchState(obj.matchState)
      : ((obj.matchState as TMatchState | null) ?? null),
  };
}

export function getOrderedSeats(seats: Record<string, RoomSeat>): RoomSeat[] {
  return Object.values(seats).sort((a, b) => a.seatIndex - b.seatIndex);
}

export function findSeatByUid(seats: Record<string, RoomSeat>, uid: string): RoomSeat | null {
  for (const seat of Object.values(seats)) {
    if (!seat.isBot && seat.uid === uid) return seat;
  }
  return null;
}

export function findFirstOpenSeatIndex(
  seats: Record<string, RoomSeat>,
  maxPlayers: number
): number | null {
  for (let i = 0; i < maxPlayers; i++) {
    const seat = seats[String(i)];
    if (!seat || (!seat.isBot && !seat.uid)) {
      return i;
    }
  }
  return null;
}

export function getConnectedHumanSeats(seats: Record<string, RoomSeat>): RoomSeat[] {
  return getOrderedSeats(seats).filter((seat) => !seat.isBot && Boolean(seat.uid) && seat.connected);
}

/**
 * Pure host-failover selector: keeps current host if connected, otherwise promotes
 * the lowest-seatIndex connected human player.
 */
export function selectNextHostUid(room: RoomRecord<unknown>): string | null {
  const connectedHumans = getConnectedHumanSeats(room.seats);
  if (connectedHumans.length === 0) return null;
  if (connectedHumans.some((seat) => seat.uid === room.hostUid)) {
    return room.hostUid;
  }
  return connectedHumans[0].uid;
}
