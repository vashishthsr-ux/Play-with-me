export type SnakesColor = 'red' | 'blue' | 'green' | 'yellow';

export type SnakesMode = 'vs_bots' | 'pass_and_play';

export type FinishRule = 'exact_100' | 'bounce_back';

export type SnakesPhase = 'playing' | 'finished';

export interface SnakesJump {
  from: number;
  to: number;
  kind: 'ladder' | 'snake';
}

export interface SnakesPlayerStats {
  laddersClimbed: number;
  snakesHit: number;
  sixesRolled: number;
  rolls: number;
}

export interface SnakesPlayer {
  color: SnakesColor;
  name: string;
  avatarId: string;
  isBot: boolean;
  /** 0 = off-board start staging before tile 1; 1..100 = board tiles */
  tile: number;
  stats: SnakesPlayerStats;
}

export interface SnakesMatchConfig {
  mode: SnakesMode;
  playerCount: 2 | 3 | 4;
  finishRule: FinishRule;
  humanName: string;
  humanAvatarId: string;
  passAndPlayNames?: Partial<Record<SnakesColor, string>>;
}

export interface SnakesTurnOutcome {
  actorColor: SnakesColor;
  diceValue: number;
  forfeitedThirdSix: boolean;
  overshotExact: boolean;
  bouncedBack: boolean;
  fromTile: number;
  /** Sequence of intermediate squares hopped across (excluding fromTile). */
  stepPath: number[];
  /** Square reached after hops, before any ladder or snake jump. */
  landedTile: number;
  jump: SnakesJump | null;
  finalTile: number;
  wonMatch: boolean;
  grantsBonusRoll: boolean;
  nextTurnIndex: number;
  nextConsecutiveSixes: number;
  message: string;
}

export interface SnakesMatchState {
  matchId: string;
  config: SnakesMatchConfig;
  turnOrder: SnakesColor[];
  currentTurnIndex: number;
  players: Record<SnakesColor, SnakesPlayer | null>;
  lastDiceValue: number;
  consecutiveSixes: number;
  phase: SnakesPhase;
  winnerColor: SnakesColor | null;
  rankings: SnakesColor[];
  turnNumber: number;
  lastMessage: string;
}

export const SNAKES_COLOR_ORDER: readonly SnakesColor[] = ['red', 'blue', 'green', 'yellow'];

export const SNAKES_COLOR_LABELS: Record<SnakesColor, string> = {
  red: 'Red',
  blue: 'Blue',
  green: 'Green',
  yellow: 'Yellow',
};

export const SNAKES_COLOR_HEX: Record<SnakesColor, { fill: string; stroke: string; light: string }> = {
  red: { fill: '#EF4444', stroke: '#991B1B', light: '#FCA5A5' },
  blue: { fill: '#3B82F6', stroke: '#1D4ED8', light: '#93C5FD' },
  green: { fill: '#22C55E', stroke: '#15803D', light: '#86EFAC' },
  yellow: { fill: '#FACC15', stroke: '#A16207', light: '#FEF08A' },
};
