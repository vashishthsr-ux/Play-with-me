export const REACTION_EMOJIS = ['😂', '🔥', '😱', '👏', '😭', '🎲'] as const;

export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

export type RoomVisibility = 'private' | 'public';

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export type RoomActionType = 'roll' | 'move' | 'skip' | 'timeout_auto' | 'time_expired';

export interface RoomSeat {
  seatIndex: number;
  color: string;
  uid: string | null;
  name: string;
  avatarId: string;
  isBot: boolean;
  connected: boolean;
  joinedAtMs: number;
  lastSeenMs: number;
  disconnectedAtMs: number | null;
}

export interface RoomAction {
  seq: number;
  type: RoomActionType;
  actorUid: string | null;
  actorColor: string | null;
  diceValue: number | null;
  tokenId: string | null;
  autoPlayed: boolean;
  createdAtMs: number;
}

export interface RoomReaction {
  emoji: ReactionEmoji;
  senderUid: string;
  sentAtMs: number;
  id: number;
}

export interface RoomRecord<TMatchState = unknown> {
  roomCode: string;
  gameId: string;
  visibility: RoomVisibility;
  queueBucket: string | null;
  status: RoomStatus;
  hostUid: string;
  maxPlayers: 2 | 3 | 4;
  speed: string;
  fillWithBots: boolean;
  createdAtMs: number;
  updatedAtMs: number;
  startedAtMs: number | null;
  finishedAtMs: number | null;
  matchmakingDeadlineMs: number | null;
  turnDeadlineMs: number | null;
  actionSeq: number;
  lastAction: RoomAction | null;
  members: Record<string, true>;
  seats: Record<string, RoomSeat>;
  reactions: Record<string, RoomReaction>;
  matchState: TMatchState | null;
}

export interface MatchmakingEntry {
  roomCode: string;
  hostUid: string;
  maxPlayers: 2 | 3 | 4;
  seatedCount: number;
  status: 'waiting' | 'locked';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StoredActiveRoom {
  roomCode: string;
  gameId: string;
}

export interface PlayerProfileInput {
  nickname: string;
  avatarId: string;
}
