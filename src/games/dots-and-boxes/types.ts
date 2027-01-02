export type DotsColor = 'red' | 'blue' | 'green' | 'yellow';

export type DotsMode = 'vs_bots' | 'pass_and_play';

export type GridSize = 3 | 4 | 5;

export type BotDifficulty = 'easy' | 'smart';

export type EdgeOrientation = 'h' | 'v';

export interface ParsedEdge {
  orientation: EdgeOrientation;
  row: number;
  col: number;
}

export interface DotsPlayer {
  color: DotsColor;
  name: string;
  initials: string;
  avatarId: string;
  isBot: boolean;
  score: number;
  currentStreak: number;
  bestStreak: number;
}

export interface DotsMatchConfig {
  mode: DotsMode;
  playerCount: 2 | 3 | 4;
  gridSize: GridSize;
  botDifficulty: BotDifficulty;
  humanName: string;
  humanAvatarId: string;
  passAndPlayNames?: Partial<Record<DotsColor, string>>;
}

export interface DotsMatchResult {
  isDraw: boolean;
  winnerColor: DotsColor | null;
  tiedColors: DotsColor[];
  rankings: DotsColor[];
}

export interface DotsMoveOutcome {
  state: DotsMatchState;
  capturedBoxIds: string[];
  grantedBonusTurn: boolean;
  finished: boolean;
}

export interface DotsMatchState {
  matchId: string;
  config: DotsMatchConfig;
  turnOrder: DotsColor[];
  currentTurnIndex: number;
  players: Record<DotsColor, DotsPlayer | null>;
  /** Map of edgeId ("h:r:c" or "v:r:c") -> claiming player color or null */
  edges: Record<string, DotsColor | null>;
  /** Map of boxId ("b:r:c") -> claiming player color or null */
  boxes: Record<string, DotsColor | null>;
  lastEdgeId: string | null;
  lastClaimedBoxIds: string[];
  claimedBoxCount: number;
  totalBoxes: number;
  phase: 'playing' | 'finished';
  result: DotsMatchResult | null;
  turnNumber: number;
  lastMessage: string;
}

export const DOTS_COLOR_ORDER: readonly DotsColor[] = ['red', 'blue', 'green', 'yellow'];

export const DOTS_COLOR_LABELS: Record<DotsColor, string> = {
  red: 'Red',
  blue: 'Blue',
  green: 'Green',
  yellow: 'Yellow',
};

export const DOTS_COLOR_HEX: Record<
  DotsColor,
  { stroke: string; fill: string; text: string; light: string }
> = {
  red: { stroke: '#F87171', fill: '#EF4444', text: '#FEE2E2', light: '#FCA5A5' },
  blue: { stroke: '#60A5FA', fill: '#3B82F6', text: '#DBEAFE', light: '#93C5FD' },
  green: { stroke: '#4ADE80', fill: '#22C55E', text: '#DCFCE7', light: '#86EFAC' },
  yellow: { stroke: '#FACC15', fill: '#EAB308', text: '#FEF9C3', light: '#FEF08A' },
};
