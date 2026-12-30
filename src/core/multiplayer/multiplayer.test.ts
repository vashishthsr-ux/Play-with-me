import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeQuickRemainingSeconds,
  createOnlineMatchState,
  getColorsForMatch,
} from '@/games/ludo/engine';
import {
  buildMatchmakingBucket,
  findFirstOpenSeatIndex,
  findSeatByUid,
  generateSixDigitRoomCode,
  isRoomStale,
  isValidRoomCode,
  normalizeLudoMatchState,
  normalizeRoomRecord,
  sanitizeRoomCode,
  selectNextHostUid,
  STALE_ROOM_TTL_MS,
  type RoomRecord,
  type RoomSeat,
} from './index';

function makeSeat(overrides: Partial<RoomSeat> & { seatIndex: number; color: string }): RoomSeat {
  return {
    uid: `uid_${overrides.seatIndex}`,
    name: `Player ${overrides.seatIndex + 1}`,
    avatarId: 'crown',
    isBot: false,
    connected: true,
    joinedAtMs: 1_700_000_000_000,
    lastSeenMs: 1_700_000_000_000,
    disconnectedAtMs: null,
    ...overrides,
  };
}

describe('Room codes & matchmaking buckets', () => {
  it('generates valid 6-digit numeric codes and sanitizes user input', () => {
    expect(generateSixDigitRoomCode(() => 0)).toBe('100000');
    expect(generateSixDigitRoomCode(() => 0.999999)).toBe('999999');
    expect(isValidRoomCode(generateSixDigitRoomCode())).toBe(true);
    expect(sanitizeRoomCode('482-910 extra')).toBe('482910');
    expect(isValidRoomCode('48291')).toBe(false);
    expect(isValidRoomCode('48291a')).toBe(false);
  });

  it('builds deterministic matchmaking bucket keys and checks 30-minute staleness', () => {
    expect(buildMatchmakingBucket('classic', 2)).toBe('classic_2');
    expect(buildMatchmakingBucket('quick_5m', 4)).toBe('quick_5m_4');

    const base = 1_700_000_000_000;
    expect(isRoomStale(base, base + STALE_ROOM_TTL_MS - 1)).toBe(false);
    expect(isRoomStale(base, base + STALE_ROOM_TTL_MS)).toBe(true);
  });
});

describe('Seat lookup, idempotent rejoin & host failover', () => {
  it('finds existing uid seat for idempotent rejoin and picks lowest open seat index', () => {
    const seats: Record<string, RoomSeat> = {
      '0': makeSeat({ seatIndex: 0, color: 'red', uid: 'host_uid' }),
      '2': makeSeat({ seatIndex: 2, color: 'yellow', uid: 'guest_uid' }),
    };

    expect(findSeatByUid(seats, 'guest_uid')?.seatIndex).toBe(2);
    expect(findSeatByUid(seats, 'unknown_uid')).toBeNull();
    expect(findFirstOpenSeatIndex(seats, 4)).toBe(1);
  });

  it('keeps connected host or promotes the next connected human seat (ignoring bots)', () => {
    const room: RoomRecord = {
      roomCode: '482910',
      gameId: 'ludo',
      visibility: 'private',
      queueBucket: null,
      status: 'playing',
      hostUid: 'uid_0',
      maxPlayers: 4,
      speed: 'classic',
      fillWithBots: true,
      createdAtMs: 1_700_000_000_000,
      updatedAtMs: 1_700_000_000_000,
      startedAtMs: 1_700_000_000_000,
      finishedAtMs: null,
      matchmakingDeadlineMs: null,
      turnDeadlineMs: null,
      actionSeq: 0,
      lastAction: null,
      members: { uid_0: true, uid_2: true, uid_3: true },
      seats: {
        '0': makeSeat({ seatIndex: 0, color: 'red', uid: 'uid_0', connected: false }),
        '1': makeSeat({ seatIndex: 1, color: 'green', uid: null, isBot: true, connected: true }),
        '2': makeSeat({ seatIndex: 2, color: 'yellow', uid: 'uid_2', connected: true }),
        '3': makeSeat({ seatIndex: 3, color: 'blue', uid: 'uid_3', connected: true }),
      },
      reactions: {},
      matchState: null,
    };

    expect(selectNextHostUid(room)).toBe('uid_2');

    room.seats['0'].connected = true;
    expect(selectNextHostUid(room)).toBe('uid_0');

    room.seats['0'].connected = false;
    room.seats['2'].connected = false;
    room.seats['3'].connected = false;
    expect(selectNextHostUid(room)).toBeNull();
  });
});

describe('RTDB MatchState normalization & online Ludo initialization', () => {
  it('initializes 2-player online match in diagonally opposite corners and stays plain JSON', () => {
    const colors = getColorsForMatch(2, 'red');
    expect(colors).toEqual(['red', 'yellow']);

    const state = createOnlineMatchState(
      {
        mode: 'online_match',
        speed: 'quick_5m',
        seats: [
          { color: 'red', name: 'Alice', avatarId: 'crown', isBot: false },
          { color: 'yellow', name: 'Maya', avatarId: 'fox', isBot: true },
        ],
        matchId: 'ludo-482910-1',
      },
      1_700_000_000_000
    );

    expect(state.turnOrder).toEqual(['red', 'yellow']);
    expect(state.players.red?.isBot).toBe(false);
    expect(state.players.yellow?.isBot).toBe(true);
    expect(state.players.green).toBeNull();
    expect(state.players.blue).toBeNull();
    expect(state.lastDiceValue).toBe(1);
    expect(state.remainingSeconds).toBe(300);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);

    // Server-clock Quick Mode remaining seconds
    expect(computeQuickRemainingSeconds(1_700_000_000_000, 1_700_000_065_900)).toBe(235);
    expect(computeQuickRemainingSeconds(1_700_000_000_000, 1_700_000_500_000)).toBe(0);
  });

  it('restores null fields and empty arrays stripped by Firebase Realtime Database', () => {
    const original = createOnlineMatchState(
      {
        mode: 'private_room',
        speed: 'classic',
        seats: [
          { color: 'red', name: 'Host', avatarId: 'crown', isBot: false },
          { color: 'yellow', name: 'Friend', avatarId: 'star', isBot: false },
        ],
        matchId: 'ludo-123456-1',
      },
      1_700_000_000_000
    );

    // Simulate Firebase RTDB stripping null keys and empty arrays on serialization
    const strippedByRtdb = {
      matchId: original.matchId,
      mode: original.mode,
      speed: original.speed,
      tokensPerPlayer: original.tokensPerPlayer,
      turnOrder: original.turnOrder,
      currentTurnIndex: 0,
      phase: 'awaiting_roll',
      lastDiceValue: 1,
      consecutiveSixes: 0,
      players: {
        red: original.players.red,
        yellow: original.players.yellow,
      },
      tokens: original.tokens,
      startedAtMs: original.startedAtMs,
      turnNumber: 1,
      lastEvent: {
        type: 'match_started',
        actorColor: 'red',
        message: original.lastEvent.message,
      },
    };

    const restored = normalizeLudoMatchState(strippedByRtdb);
    expect(restored).toEqual(original);

    const wrappedRoom = normalizeRoomRecord(
      {
        roomCode: '123456',
        gameId: 'ludo',
        visibility: 'private',
        status: 'playing',
        hostUid: 'u1',
        maxPlayers: 2,
        speed: 'classic',
        createdAtMs: 1,
        updatedAtMs: 2,
        members: { u1: true },
        seats: { '0': makeSeat({ seatIndex: 0, color: 'red', uid: 'u1' }) },
        matchState: strippedByRtdb,
      },
      normalizeLudoMatchState
    );

    expect(wrappedRoom?.matchState).toEqual(original);
    expect(wrappedRoom?.reactions).toEqual({});
    expect(wrappedRoom?.lastAction).toBeNull();
  });
});

describe('Firebase RTDB security rules safeguards', () => {
  it('blocks /rooms and /matchmaking root reads/writes and restricts $roomCode writes', () => {
    const raw = readFileSync(resolve(process.cwd(), 'firebase.database.rules.json'), 'utf-8');
    const rules = JSON.parse(raw) as {
      rules: {
        '.read': boolean;
        '.write': boolean;
        rooms: {
          '.read': boolean;
          '.write': boolean;
          $roomCode: { '.read': string; '.write': string };
        };
        matchmaking: {
          '.read': boolean;
          '.write': boolean;
          $gameId: {
            $bucketKey: { '.read': string; '.write': boolean; '.indexOn': string[] };
          };
        };
      };
    };

    expect(rules.rules['.read']).toBe(false);
    expect(rules.rules['.write']).toBe(false);
    expect(rules.rules.rooms['.read']).toBe(false);
    expect(rules.rules.rooms['.write']).toBe(false);
    expect(rules.rules.matchmaking['.read']).toBe(false);
    expect(rules.rules.matchmaking['.write']).toBe(false);

    const roomWrite = rules.rules.rooms.$roomCode['.write'];
    expect(roomWrite).toContain('!data.exists()');
    expect(roomWrite).toContain("data.child('status').val() == 'waiting'");
    expect(roomWrite).toContain("data.child('members').child(auth.uid).val() == true");
    expect(roomWrite).toContain("newData.val() == null && data.child('updatedAtMs').val() < now - 1800000");

    const bucket = rules.rules.matchmaking.$gameId.$bucketKey;
    expect(bucket['.write']).toBe(false);
    expect(bucket['.indexOn']).toContain('updatedAtMs');
  });
});
