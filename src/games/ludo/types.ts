export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';

export type LudoMode = 'vs_bots' | 'pass_and_play' | 'private_room' | 'online_match';

export type LudoSpeed = 'classic' | 'quick_5m';

export type MatchPhase =
  | 'awaiting_roll'
  | 'awaiting_move'
  | 'no_valid_moves'
  | 'three_sixes_forfeit'
  | 'finished';

export type WinReason = 'all_tokens_home' | 'time_expired' | 'time_expired_draw';

export interface BoardCoord {
  row: number;
  col: number;
}

export interface TokenState {
  id: string;
  color: PlayerColor;
  /** 0..3 (or 0..1 in quick mode) */
  slotIndex: number;
  /**
   * -1 = in Home Yard
   * 0..50 = on 52-tile main outer loop (0 = color start tile, 50 = entry tile before home column)
   * 51..55 = on color's 5-tile Home Column
   * 56 = reached central Home triangle
   */
  progress: number;
}

export interface PlayerStats {
  captures: number;
  sixesRolled: number;
  tilesMoved: number;
  tokensHome: number;
  score: number;
}

export interface PlayerState {
  color: PlayerColor;
  name: string;
  avatarId: string;
  isBot: boolean;
  /** Consecutive non-six rolls; resets immediately when this player rolls a 6. */
  turnsWithoutSix: number;
  stats: PlayerStats;
}

export interface MoveOption {
  tokenId: string;
  color: PlayerColor;
  fromProgress: number;
  toProgress: number;
  steps: number;
  capturesTokenIds: string[];
  reachesHome: boolean;
  unlocksFromYard: boolean;
  landsOnSafeTile: boolean;
  landsOnStarTile: boolean;
  /** Plain array of intermediate + destination progress values for step-by-step hop animation */
  pathProgress: number[];
}

export interface MatchEvent {
  type:
    | 'match_started'
    | 'dice_rolled'
    | 'token_moved'
    | 'capture'
    | 'token_home'
    | 'bonus_roll'
    | 'no_valid_moves'
    | 'three_sixes_forfeit'
    | 'match_won'
    | 'match_draw';
  actorColor: PlayerColor | null;
  diceValue: number | null;
  tokenId: string | null;
  capturedTokenIds: string[];
  message: string;
}

export interface MatchResult {
  winnerColor: PlayerColor | null;
  isDraw: boolean;
  tiedColors: PlayerColor[];
  reason: WinReason;
  rankings: PlayerColor[];
}

export interface MatchConfig {
  mode: LudoMode;
  speed: LudoSpeed;
  playerCount: 2 | 3 | 4;
  humanColor: PlayerColor;
  humanName: string;
  humanAvatarId: string;
  /** Optional custom names for Pass & Play players indexed 0..playerCount-1 */
  localPlayerNames?: string[];
  /** Optional custom bot names for vs_bots mode */
  botNames?: string[];
}

export interface OnlineSeatInput {
  color: PlayerColor;
  name: string;
  avatarId: string;
  isBot: boolean;
}

/**
 * 100% plain JSON-serializable match state (no Map, Set, Date, or class instances)
 * so it can sync directly with Firebase Realtime Database in Phase 3.
 */
export interface MatchState {
  matchId: string;
  mode: LudoMode;
  speed: LudoSpeed;
  tokensPerPlayer: 2 | 4;
  turnOrder: PlayerColor[];
  currentTurnIndex: number;
  phase: MatchPhase;
  /** Persistent resting face: initializes to 1 and is never cleared between turns. */
  lastDiceValue: number;
  diceValue: number | null;
  consecutiveSixes: number;
  validMoves: MoveOption[];
  players: Record<PlayerColor, PlayerState | null>;
  tokens: TokenState[];
  /** Quick 5-Minute Mode countdown in seconds (300 -> 0); null in Classic Mode */
  remainingSeconds: number | null;
  startedAtMs: number;
  turnNumber: number;
  lastEvent: MatchEvent;
  result: MatchResult | null;
}
