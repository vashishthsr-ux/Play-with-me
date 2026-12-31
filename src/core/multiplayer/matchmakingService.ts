import { get, onValue, ref, remove, runTransaction, set } from 'firebase/database';
import { getFirebaseDatabase, serverNow } from './firebase';
import { isRoomStale, MATCHMAKING_COUNTDOWN_MS } from './normalizer';
import { createRoom, joinRoom } from './roomService';
import type { MatchmakingEntry, PlayerProfileInput, RoomRecord } from './types';

export function buildMatchmakingBucket(speed: string, maxPlayers: 2 | 3 | 4): string {
  return `${speed}_${maxPlayers}`;
}

/**
 * Opportunistically removes stale (>30 min) entries strictly inside /matchmaking/{gameId}/{bucketKey}
 * and their corresponding stale /rooms/{roomCode} nodes (never scans /rooms root).
 */
export async function cleanupStaleMatchmakingEntries(
  gameId: string,
  bucketKey: string,
  rawEntries: Record<string, unknown> | null
): Promise<MatchmakingEntry[]> {
  if (!rawEntries || typeof rawEntries !== 'object') return [];
  const db = getFirebaseDatabase();
  const now = serverNow();
  const activeCandidates: MatchmakingEntry[] = [];
  const cleanupTasks: Promise<unknown>[] = [];

  for (const [roomCode, raw] of Object.entries(rawEntries)) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    const updatedAtMs = typeof obj.updatedAtMs === 'number' ? obj.updatedAtMs : 0;
    const createdAtMs = typeof obj.createdAtMs === 'number' ? obj.createdAtMs : updatedAtMs;
    const status = obj.status === 'locked' ? 'locked' : 'waiting';
    const maxPlayers = obj.maxPlayers === 2 || obj.maxPlayers === 3 || obj.maxPlayers === 4 ? obj.maxPlayers : 4;
    const seatedCount = typeof obj.seatedCount === 'number' ? obj.seatedCount : 0;

    if (isRoomStale(updatedAtMs || createdAtMs, now)) {
      cleanupTasks.push(
        remove(ref(db, `matchmaking/${gameId}/${bucketKey}/${roomCode}`)).catch(() => {}),
        remove(ref(db, `rooms/${roomCode}`)).catch(() => {})
      );
      continue;
    }

    if (status === 'waiting' && seatedCount < maxPlayers) {
      activeCandidates.push({
        roomCode,
        hostUid: typeof obj.hostUid === 'string' ? obj.hostUid : '',
        maxPlayers,
        seatedCount,
        status,
        createdAtMs,
        updatedAtMs,
      });
    }
  }

  if (cleanupTasks.length > 0) {
    await Promise.allSettled(cleanupTasks);
  }

  // Prefer rooms closest to filling up so players match faster
  return activeCandidates.sort((a, b) => b.seatedCount - a.seatedCount || a.createdAtMs - b.createdAtMs);
}

export async function removeMatchmakingEntry(
  gameId: string,
  bucketKey: string,
  roomCode: string
): Promise<void> {
  const db = getFirebaseDatabase();
  await remove(ref(db, `matchmaking/${gameId}/${bucketKey}/${roomCode}`)).catch(() => {
    // Ignore
  });
}

export async function findOrCreateMatchmakingRoom<TMatchState = unknown>(
  params: {
    gameId: string;
    speed: string;
    maxPlayers: 2 | 4;
    uid: string;
    profile: PlayerProfileInput;
    getSeatColors: (maxPlayers: 2 | 3 | 4) => readonly string[];
  },
  normalizeMatchState?: (raw: unknown) => TMatchState | null
): Promise<{ room: RoomRecord<TMatchState>; seatIndex: number; created: boolean }> {
  const db = getFirebaseDatabase();
  const bucketKey = buildMatchmakingBucket(params.speed, params.maxPlayers);
  const bucketRef = ref(db, `matchmaking/${params.gameId}/${bucketKey}`);

  const snapshot = await get(bucketRef);
  const candidates = await cleanupStaleMatchmakingEntries(
    params.gameId,
    bucketKey,
    snapshot.exists() ? (snapshot.val() as Record<string, unknown>) : null
  );

  for (const candidate of candidates) {
    const entryRef = ref(db, `matchmaking/${params.gameId}/${bucketKey}/${candidate.roomCode}`);
    const now = serverNow();

    if (candidate.hostUid === params.uid) {
      // Already hosting this waiting room; rejoin directly without incrementing seatedCount
      try {
        const joined = await joinRoom<TMatchState>(
          {
            roomCode: candidate.roomCode,
            expectedGameId: params.gameId,
            uid: params.uid,
            profile: params.profile,
            getSeatColors: params.getSeatColors,
          },
          normalizeMatchState
        );
        return { room: joined.room, seatIndex: joined.seatIndex, created: false };
      } catch {
        await removeMatchmakingEntry(params.gameId, bucketKey, candidate.roomCode);
        continue;
      }
    }

    let stopPriming: () => void = () => {};
    let reserved = false;
    try {
      const entryExists = await new Promise<boolean>((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            reject(new Error('Timed out while reserving matchmaking seat.'));
          }
        }, 8000);

        stopPriming = onValue(
          entryRef,
          (snap) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(snap.exists());
            }
          },
          (err) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              reject(err);
            }
          }
        );
      });

      if (!entryExists) {
        await removeMatchmakingEntry(params.gameId, bucketKey, candidate.roomCode);
        continue;
      }

      const reservation = await runTransaction(
        entryRef,
        (current) => {
          if (!current || typeof current !== 'object') return undefined;
          const entry = current as MatchmakingEntry;
          if (entry.status !== 'waiting' || entry.seatedCount >= entry.maxPlayers) {
            return undefined;
          }
          const nextCount = entry.seatedCount + 1;
          return {
            ...entry,
            seatedCount: nextCount,
            status: nextCount >= entry.maxPlayers ? 'locked' : 'waiting',
            updatedAtMs: now,
          };
        },
        { applyLocally: false }
      );
      reserved = reservation.committed;
    } catch {
      continue;
    } finally {
      stopPriming();
    }

    if (!reserved) continue;

    try {
      const joined = await joinRoom<TMatchState>(
        {
          roomCode: candidate.roomCode,
          expectedGameId: params.gameId,
          uid: params.uid,
          profile: params.profile,
          getSeatColors: params.getSeatColors,
        },
        normalizeMatchState
      );

      if (joined.room.maxPlayers <= Object.keys(joined.room.seats).length) {
        await removeMatchmakingEntry(params.gameId, bucketKey, candidate.roomCode);
      }

      return { room: joined.room, seatIndex: joined.seatIndex, created: false };
    } catch {
      // Room was already locked, started, or deleted; clear stale queue entry and try next candidate
      await removeMatchmakingEntry(params.gameId, bucketKey, candidate.roomCode);
    }
  }

  // No open room found: create a fresh matchmaking room with a server-synced 10-second countdown
  const now = serverNow();
  const created = await createRoom<TMatchState>(
    {
      gameId: params.gameId,
      visibility: 'public',
      queueBucket: bucketKey,
      maxPlayers: params.maxPlayers,
      speed: params.speed,
      hostUid: params.uid,
      profile: params.profile,
      seatColors: params.getSeatColors(params.maxPlayers),
      fillWithBots: true,
      matchmakingDeadlineMs: now + MATCHMAKING_COUNTDOWN_MS,
    },
    normalizeMatchState
  );

  const entry: MatchmakingEntry = {
    roomCode: created.room.roomCode,
    hostUid: params.uid,
    maxPlayers: params.maxPlayers,
    seatedCount: 1,
    status: 'waiting',
    createdAtMs: now,
    updatedAtMs: now,
  };

  await set(ref(db, `matchmaking/${params.gameId}/${bucketKey}/${created.room.roomCode}`), entry);

  return { room: created.room, seatIndex: created.seatIndex, created: true };
}
