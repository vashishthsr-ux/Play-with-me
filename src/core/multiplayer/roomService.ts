import {
  onDisconnect,
  onValue,
  ref,
  remove,
  runTransaction,
  set,
  update,
  type OnDisconnect,
} from 'firebase/database';
import { getFirebaseDatabase, serverNow, serverTimestamp } from './firebase';
import {
  findFirstOpenSeatIndex,
  findSeatByUid,
  generateSixDigitRoomCode,
  getConnectedHumanSeats,
  getOrderedSeats,
  isValidRoomCode,
  normalizeRoomRecord,
  selectNextHostUid,
  TURN_AFK_TIMEOUT_MS,
} from './normalizer';
import type {
  PlayerProfileInput,
  ReactionEmoji,
  RoomAction,
  RoomRecord,
  RoomSeat,
  RoomVisibility,
  StoredActiveRoom,
} from './types';

const ACTIVE_ROOM_STORAGE_KEY = 'pwm_active_online_room_v1';

// Registry of active OnDisconnect handles per room so voluntary leaves and deletions always cancel them first.
const activeDisconnectHandles = new Map<string, Set<OnDisconnect>>();

function registerDisconnectHandle(roomCode: string, handle: OnDisconnect): void {
  let setForRoom = activeDisconnectHandles.get(roomCode);
  if (!setForRoom) {
    setForRoom = new Set();
    activeDisconnectHandles.set(roomCode, setForRoom);
  }
  setForRoom.add(handle);
}

/** Cancels all registered onDisconnect() handlers for a room so leaving/deleting never resurrects ghost nodes. */
export async function cancelRoomDisconnectHandlers(roomCode: string): Promise<void> {
  const handles = activeDisconnectHandles.get(roomCode);
  if (!handles || handles.size === 0) return;
  activeDisconnectHandles.delete(roomCode);
  await Promise.allSettled(Array.from(handles).map((handle) => handle.cancel()));
}

export function saveActiveRoomSession(session: StoredActiveRoom): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(ACTIVE_ROOM_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage restriction in private windows
  }
}

export function loadActiveRoomSession(expectedGameId?: string): StoredActiveRoom | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_ROOM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredActiveRoom>;
    if (
      typeof parsed.roomCode === 'string' &&
      isValidRoomCode(parsed.roomCode) &&
      typeof parsed.gameId === 'string'
    ) {
      if (expectedGameId && parsed.gameId !== expectedGameId) return null;
      return { roomCode: parsed.roomCode, gameId: parsed.gameId };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearActiveRoomSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(ACTIVE_ROOM_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export interface CreateRoomParams {
  gameId: string;
  visibility: RoomVisibility;
  queueBucket?: string | null;
  maxPlayers: 2 | 3 | 4;
  speed: string;
  hostUid: string;
  profile: PlayerProfileInput;
  seatColors: readonly string[];
  fillWithBots?: boolean;
  matchmakingDeadlineMs?: number | null;
}

export async function createRoom<TMatchState = unknown>(
  params: CreateRoomParams,
  normalizeMatchState?: (raw: unknown) => TMatchState | null
): Promise<{ room: RoomRecord<TMatchState>; seatIndex: number }> {
  const db = getFirebaseDatabase();
  const now = serverNow();
  const hostSeat: RoomSeat = {
    seatIndex: 0,
    color: params.seatColors[0] ?? 'red',
    uid: params.hostUid,
    name: params.profile.nickname.trim().slice(0, 16) || 'Player 1',
    avatarId: params.profile.avatarId || 'crown',
    isBot: false,
    connected: true,
    joinedAtMs: now,
    lastSeenMs: now,
    disconnectedAtMs: null,
  };

  for (let attempt = 0; attempt < 10; attempt++) {
    const roomCode = generateSixDigitRoomCode();
    const roomRef = ref(db, `rooms/${roomCode}`);
    const newRecord: RoomRecord<TMatchState> = {
      roomCode,
      gameId: params.gameId,
      visibility: params.visibility,
      queueBucket: params.queueBucket ?? null,
      status: 'waiting',
      hostUid: params.hostUid,
      maxPlayers: params.maxPlayers,
      speed: params.speed,
      fillWithBots: params.fillWithBots ?? true,
      createdAtMs: now,
      updatedAtMs: now,
      startedAtMs: null,
      finishedAtMs: null,
      matchmakingDeadlineMs: params.matchmakingDeadlineMs ?? null,
      turnDeadlineMs: null,
      actionSeq: 0,
      lastAction: null,
      members: { [params.hostUid]: true },
      seats: { '0': hostSeat },
      reactions: {},
      matchState: null,
    };

    const tx = await runTransaction(
      roomRef,
      (current) => {
        if (current !== null) return undefined;
        return newRecord;
      },
      { applyLocally: false }
    );

    if (tx.committed && tx.snapshot.exists()) {
      const normalized = normalizeRoomRecord(tx.snapshot.val(), normalizeMatchState);
      if (normalized) {
        saveActiveRoomSession({ roomCode, gameId: params.gameId });
        return { room: normalized, seatIndex: 0 };
      }
    }
  }

  throw new Error('Could not allocate a unique 6-digit room code. Please try again.');
}

export interface JoinRoomResult<TMatchState = unknown> {
  room: RoomRecord<TMatchState>;
  seatIndex: number;
  rejoined: boolean;
}

/**
 * Joins an open seat in /rooms/{roomCode} using Firebase runTransaction.
 * Idempotent: if uid already holds a seat in this room, returns that seat and marks connected=true.
 */
export async function joinRoom<TMatchState = unknown>(
  params: {
    roomCode: string;
    expectedGameId: string;
    uid: string;
    profile: PlayerProfileInput;
    getSeatColors: (maxPlayers: 2 | 3 | 4) => readonly string[];
  },
  normalizeMatchState?: (raw: unknown) => TMatchState | null
): Promise<JoinRoomResult<TMatchState>> {
  if (!isValidRoomCode(params.roomCode)) {
    throw new Error('Please enter a valid 6-digit room code.');
  }

  const db = getFirebaseDatabase();
  const roomRef = ref(db, `rooms/${params.roomCode}`);

  let assignedSeatIndex = -1;
  let rejoinedExistingSeat = false;
  let abortReason = 'Could not join this room.';
  let stopPriming: () => void = () => {};

  try {
    // Prime Firebase's local cache with a live listener first so runTransaction
    // does not fire with null on a cold path and abort before checking the server.
    const initialExists = await new Promise<boolean>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('Timed out while looking up this room. Please try again.'));
        }
      }, 10000);

      stopPriming = onValue(
        roomRef,
        (snapshot) => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(snapshot.exists());
          }
        },
        (error) => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            reject(error);
          }
        }
      );
    });

    if (!initialExists) {
      throw new Error('Room not found or has already expired.');
    }

    const tx = await runTransaction(
      roomRef,
      (currentRaw) => {
        if (currentRaw === null) {
          abortReason = 'Room not found or has already expired.';
          return undefined;
        }

        const current = normalizeRoomRecord<TMatchState>(currentRaw, normalizeMatchState);
        if (!current) {
          abortReason = 'Room data is invalid.';
          return undefined;
        }

        if (current.gameId !== params.expectedGameId) {
          abortReason = 'This room code belongs to a different game.';
          return undefined;
        }

        const now = serverNow();
        const existingSeat = findSeatByUid(current.seats, params.uid);

        // Safeguard #4: Idempotent rejoin if auth.uid already occupies a seat.
        if (existingSeat) {
          assignedSeatIndex = existingSeat.seatIndex;
          rejoinedExistingSeat = true;
          const nextSeats = {
            ...current.seats,
            [String(existingSeat.seatIndex)]: {
              ...existingSeat,
              connected: true,
              disconnectedAtMs: null,
              lastSeenMs: now,
              name:
                current.status === 'waiting'
                  ? params.profile.nickname.trim().slice(0, 16) || existingSeat.name
                  : existingSeat.name,
              avatarId: current.status === 'waiting' ? params.profile.avatarId : existingSeat.avatarId,
            },
          };
          const nextMembers = { ...current.members, [params.uid]: true as const };
          return {
            ...current,
            seats: nextSeats,
            members: nextMembers,
            updatedAtMs: now,
          };
        }

        if (current.status !== 'waiting') {
          abortReason = 'This match has already started.';
          return undefined;
        }

        const openIndex = findFirstOpenSeatIndex(current.seats, current.maxPlayers);
        if (openIndex === null) {
          abortReason = 'This room is already full.';
          return undefined;
        }

        const colors = params.getSeatColors(current.maxPlayers);
        const seatColor = colors[openIndex] ?? 'red';
        assignedSeatIndex = openIndex;
        rejoinedExistingSeat = false;

        const newSeat: RoomSeat = {
          seatIndex: openIndex,
          color: seatColor,
          uid: params.uid,
          name: params.profile.nickname.trim().slice(0, 16) || `Player ${openIndex + 1}`,
          avatarId: params.profile.avatarId || 'crown',
          isBot: false,
          connected: true,
          joinedAtMs: now,
          lastSeenMs: now,
          disconnectedAtMs: null,
        };

        return {
          ...current,
          seats: {
            ...current.seats,
            [String(openIndex)]: newSeat,
          },
          members: {
            ...current.members,
            [params.uid]: true as const,
          },
          updatedAtMs: now,
        };
      },
      { applyLocally: false }
    );

    if (!tx.committed || !tx.snapshot.exists() || assignedSeatIndex < 0) {
      throw new Error(abortReason);
    }

    const normalized = normalizeRoomRecord<TMatchState>(tx.snapshot.val(), normalizeMatchState);
    if (!normalized) {
      throw new Error('Room state could not be loaded.');
    }

    saveActiveRoomSession({ roomCode: normalized.roomCode, gameId: normalized.gameId });
    return {
      room: normalized,
      seatIndex: assignedSeatIndex,
      rejoined: rejoinedExistingSeat,
    };
  } finally {
    stopPriming();
  }
}

export function subscribeToRoom<TMatchState = unknown>(
  roomCode: string,
  onRoom: (room: RoomRecord<TMatchState> | null) => void,
  normalizeMatchState?: (raw: unknown) => TMatchState | null,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDatabase();
  const roomRef = ref(db, `rooms/${roomCode}`);
  return onValue(
    roomRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onRoom(null);
        return;
      }
      onRoom(normalizeRoomRecord<TMatchState>(snapshot.val(), normalizeMatchState));
    },
    (error) => {
      onError?.(error);
    }
  );
}

/**
 * Tracks Firebase .info/connected + onDisconnect() for a player's seat.
 * Returns an async-safe cleanup function that cancels onDisconnect() handlers.
 */
export function bindRoomPresence(
  roomCode: string,
  seatIndex: number,
  onConnectionChange?: (connected: boolean) => void
): () => void {
  const db = getFirebaseDatabase();
  const connectedRef = ref(db, '.info/connected');
  const seatRef = ref(db, `rooms/${roomCode}/seats/${seatIndex}`);
  let disposed = false;

  const unsubscribe = onValue(connectedRef, (snapshot) => {
    const isConnected = snapshot.val() === true;
    onConnectionChange?.(isConnected);
    if (!isConnected || disposed) return;

    const disconnectHandle = onDisconnect(seatRef);
    registerDisconnectHandle(roomCode, disconnectHandle);

    void disconnectHandle
      .update({
        connected: false,
        disconnectedAtMs: serverTimestamp(),
        lastSeenMs: serverTimestamp(),
      })
      .then(() => {
        if (disposed) {
          return disconnectHandle.cancel();
        }
        return update(seatRef, {
          connected: true,
          disconnectedAtMs: null,
          lastSeenMs: serverTimestamp(),
        });
      })
      .catch(() => {
        // Ignore transient disconnect registration failures
      });
  });

  return () => {
    disposed = true;
    unsubscribe();
    void cancelRoomDisconnectHandlers(roomCode);
  };
}

export async function updateLobbySeatProfile(
  roomCode: string,
  seatIndex: number,
  profile: PlayerProfileInput
): Promise<void> {
  const db = getFirebaseDatabase();
  const cleanName = profile.nickname.trim().slice(0, 16) || `Player ${seatIndex + 1}`;
  await update(ref(db, `rooms/${roomCode}`), {
    [`seats/${seatIndex}/name`]: cleanName,
    [`seats/${seatIndex}/avatarId`]: profile.avatarId || 'crown',
    updatedAtMs: serverNow(),
  });
}

export async function updateRoomFillWithBots(
  roomCode: string,
  fillWithBots: boolean
): Promise<void> {
  const db = getFirebaseDatabase();
  await update(ref(db, `rooms/${roomCode}`), {
    fillWithBots,
    updatedAtMs: serverNow(),
  });
}

export async function kickLobbySeat(
  roomCode: string,
  hostUid: string,
  seatIndexToKick: number
): Promise<void> {
  const db = getFirebaseDatabase();
  const roomRef = ref(db, `rooms/${roomCode}`);
  await runTransaction(roomRef, (currentRaw) => {
    const current = normalizeRoomRecord(currentRaw);
    if (!current || current.status !== 'waiting' || current.hostUid !== hostUid) {
      return undefined;
    }
    const target = current.seats[String(seatIndexToKick)];
    if (!target || target.uid === hostUid) return undefined;

    const nextSeats = { ...current.seats };
    delete nextSeats[String(seatIndexToKick)];

    const nextMembers = { ...current.members };
    if (target.uid) {
      delete nextMembers[target.uid];
    }

    return {
      ...current,
      seats: nextSeats,
      members: nextMembers,
      updatedAtMs: serverNow(),
    };
  });
}

/**
 * Cleanly leaves a room. Always cancels onDisconnect() handlers first (Safeguard #3)
 * and deletes the room immediately if no connected human players remain.
 */
export async function leaveRoom(roomCode: string, uid: string): Promise<void> {
  clearActiveRoomSession();
  await cancelRoomDisconnectHandlers(roomCode);

  const db = getFirebaseDatabase();
  const roomRef = ref(db, `rooms/${roomCode}`);
  let cleanupBucket: { gameId: string; queueBucket: string } | null = null;

  await runTransaction(roomRef, (currentRaw) => {
    const current = normalizeRoomRecord(currentRaw);
    if (!current) return undefined;

    const now = serverNow();
    const mySeat = findSeatByUid(current.seats, uid);
    if (!mySeat) return undefined;

    if (current.status === 'waiting') {
      const nextSeats = { ...current.seats };
      delete nextSeats[String(mySeat.seatIndex)];
      const nextMembers = { ...current.members };
      delete nextMembers[uid];

      const remainingHumans = getOrderedSeats(nextSeats).filter((s) => !s.isBot && Boolean(s.uid));
      if (remainingHumans.length === 0) {
        if (current.queueBucket) {
          cleanupBucket = { gameId: current.gameId, queueBucket: current.queueBucket };
        }
        return null;
      }

      const nextHostUid =
        current.hostUid === uid ? (remainingHumans[0].uid ?? '') : current.hostUid;

      return {
        ...current,
        hostUid: nextHostUid,
        seats: nextSeats,
        members: nextMembers,
        updatedAtMs: now,
      };
    }

    // Playing or finished: mark seat disconnected; delete room if zero connected humans remain.
    const nextSeats: Record<string, RoomSeat> = {
      ...current.seats,
      [String(mySeat.seatIndex)]: {
        ...mySeat,
        connected: false,
        disconnectedAtMs: now,
        lastSeenMs: now,
      },
    };

    const remainingConnected = getConnectedHumanSeats(nextSeats);
    if (remainingConnected.length === 0) {
      if (current.queueBucket) {
        cleanupBucket = { gameId: current.gameId, queueBucket: current.queueBucket };
      }
      return null;
    }

    const nextHostUid =
      current.hostUid === uid ? (remainingConnected[0].uid ?? current.hostUid) : current.hostUid;

    return {
      ...current,
      hostUid: nextHostUid,
      seats: nextSeats,
      updatedAtMs: now,
    };
  });

  if (cleanupBucket) {
    const { gameId, queueBucket } = cleanupBucket;
    await remove(ref(db, `matchmaking/${gameId}/${queueBucket}/${roomCode}`)).catch(() => {
      // Ignore cleanup race
    });
  }
}

/** Promotes the next connected human player to hostUid when the current host is offline. */
export async function attemptHostFailover(roomCode: string): Promise<string | null> {
  const db = getFirebaseDatabase();
  const roomRef = ref(db, `rooms/${roomCode}`);
  let promotedUid: string | null = null;

  await runTransaction(roomRef, (currentRaw) => {
    const current = normalizeRoomRecord(currentRaw);
    if (!current) return undefined;
    const candidate = selectNextHostUid(current);
    if (!candidate || candidate === current.hostUid) return undefined;
    promotedUid = candidate;
    return {
      ...current,
      hostUid: candidate,
      updatedAtMs: serverNow(),
    };
  });

  return promotedUid;
}

export async function startRoomMatch<TMatchState>(
  roomCode: string,
  finalSeats: Record<string, RoomSeat>,
  initialMatchState: TMatchState
): Promise<boolean> {
  const db = getFirebaseDatabase();
  const roomRef = ref(db, `rooms/${roomCode}`);

  // Read current room safely once (handles both sync cached callbacks and cold async reads)
  const currentRaw = await new Promise<unknown>((resolve, reject) => {
    let settled = false;
    let unsubscribe: (() => void) | null = null;
    const finish = (cb: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
      cb();
    };
    const timer = setTimeout(() => {
      finish(() => reject(new Error('Timed out while reading room before starting.')));
    }, 10000);

    const unsub = onValue(
      roomRef,
      (snapshot) => finish(() => resolve(snapshot.exists() ? snapshot.val() : null)),
      (error) => finish(() => reject(error))
    );
    if (settled) {
      unsub();
    } else {
      unsubscribe = unsub;
    }
  });

  const current = normalizeRoomRecord<TMatchState>(currentRaw);
  if (!current) {
    throw new Error('Could not read room data to start the match.');
  }
  if (current.status !== 'waiting') {
    return false;
  }

  const now = serverNow();
  // Strip any undefined fields (which Firebase RTDB rejects) and update only the start fields
  // so members and reactions nodes are left untouched.
  const payload = JSON.parse(
    JSON.stringify({
      status: 'playing',
      seats: finalSeats,
      matchState: initialMatchState,
      startedAtMs: now,
      finishedAtMs: null,
      matchmakingDeadlineMs: null,
      turnDeadlineMs: now + TURN_AFK_TIMEOUT_MS,
      actionSeq: 0,
      lastAction: null,
      updatedAtMs: now,
    })
  ) as Record<string, unknown>;

  await update(roomRef, payload);

  if (current.queueBucket) {
    await remove(ref(db, `matchmaking/${current.gameId}/${current.queueBucket}/${roomCode}`)).catch(
      () => {
        // Ignore cleanup race
      }
    );
  }

  return true;
}

export async function publishRoomAction<TMatchState extends { phase: string }>(
  roomCode: string,
  expectedSeq: number,
  action: Omit<RoomAction, 'seq' | 'createdAtMs'>,
  nextMatchState: TMatchState
): Promise<boolean> {
  const db = getFirebaseDatabase();
  const roomRef = ref(db, `rooms/${roomCode}`);

  // Read current room safely once before applying targeted update
  const currentRaw = await new Promise<unknown>((resolve, reject) => {
    let settled = false;
    let unsubscribe: (() => void) | null = null;
    const finish = (cb: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
      cb();
    };
    const timer = setTimeout(() => {
      finish(() => reject(new Error('Timed out while syncing the current turn.')));
    }, 10000);

    const unsub = onValue(
      roomRef,
      (snapshot) => finish(() => resolve(snapshot.exists() ? snapshot.val() : null)),
      (error) => finish(() => reject(error))
    );
    if (settled) {
      unsub();
    } else {
      unsubscribe = unsub;
    }
  });

  const current = normalizeRoomRecord<TMatchState>(currentRaw);
  if (!current || current.status !== 'playing') return false;
  if (current.actionSeq !== expectedSeq) return false;

  const now = serverNow();
  const nextSeq = expectedSeq + 1;
  const isFinished = nextMatchState.phase === 'finished';

  // Strip any undefined fields and update only action fields so reactions/members/seats stay untouched
  const payload = JSON.parse(
    JSON.stringify({
      status: isFinished ? 'finished' : 'playing',
      actionSeq: nextSeq,
      lastAction: {
        ...action,
        seq: nextSeq,
        createdAtMs: now,
      },
      matchState: nextMatchState,
      turnDeadlineMs: isFinished ? null : now + TURN_AFK_TIMEOUT_MS,
      finishedAtMs: isFinished ? now : null,
      updatedAtMs: now,
    })
  ) as Record<string, unknown>;

  await update(roomRef, payload);
  return true;
}

export async function sendRoomReaction(
  roomCode: string,
  seatIndex: number,
  senderUid: string,
  emoji: ReactionEmoji
): Promise<void> {
  const db = getFirebaseDatabase();
  const now = serverNow();
  await set(ref(db, `rooms/${roomCode}/reactions/${seatIndex}`), {
    emoji,
    senderUid,
    sentAtMs: now,
    id: now,
  });
}

export async function rematchPrivateRoom<TMatchState>(
  roomCode: string,
  nextSeats: Record<string, RoomSeat>,
  freshMatchState: TMatchState
): Promise<boolean> {
  const db = getFirebaseDatabase();
  const roomRef = ref(db, `rooms/${roomCode}`);

  const currentRaw = await new Promise<unknown>((resolve, reject) => {
    let settled = false;
    let unsubscribe: (() => void) | null = null;
    const finish = (cb: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
      cb();
    };
    const timer = setTimeout(() => {
      finish(() => reject(new Error('Timed out while preparing rematch.')));
    }, 10000);

    const unsub = onValue(
      roomRef,
      (snapshot) => finish(() => resolve(snapshot.exists() ? snapshot.val() : null)),
      (error) => finish(() => reject(error))
    );
    if (settled) {
      unsub();
    } else {
      unsubscribe = unsub;
    }
  });

  const current = normalizeRoomRecord<TMatchState>(currentRaw);
  if (!current || current.visibility !== 'private') return false;

  const now = serverNow();
  const payload = JSON.parse(
    JSON.stringify({
      status: 'playing',
      seats: nextSeats,
      matchState: freshMatchState,
      startedAtMs: now,
      finishedAtMs: null,
      turnDeadlineMs: now + TURN_AFK_TIMEOUT_MS,
      actionSeq: 0,
      lastAction: null,
      reactions: null,
      updatedAtMs: now,
    })
  ) as Record<string, unknown>;

  await update(roomRef, payload);
  return true;
}

/** Cancels onDisconnect() handlers first, then deletes the room and any leftover matchmaking entry. */
export async function deleteRoomSafely(
  roomCode: string,
  queueInfo?: { gameId: string; queueBucket: string | null }
): Promise<void> {
  await cancelRoomDisconnectHandlers(roomCode);
  const db = getFirebaseDatabase();
  await remove(ref(db, `rooms/${roomCode}`)).catch(() => {
    // Ignore if already removed by another member
  });
  if (queueInfo?.queueBucket) {
    await remove(
      ref(db, `matchmaking/${queueInfo.gameId}/${queueInfo.queueBucket}/${roomCode}`)
    ).catch(() => {
      // Ignore
    });
  }
}
