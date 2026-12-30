import type {
  BoardCoord,
  LudoMode,
  LudoSpeed,
  MatchConfig,
  MatchResult,
  MatchState,
  MoveOption,
  OnlineSeatInput,
  PlayerColor,
  PlayerState,
  TokenState,
} from './types';

export const CLOCKWISE_COLORS: readonly PlayerColor[] = ['red', 'green', 'yellow', 'blue'] as const;

export const OPPOSITE_COLOR: Record<PlayerColor, PlayerColor> = {
  red: 'yellow',
  yellow: 'red',
  green: 'blue',
  blue: 'green',
};

export const COLOR_START_INDEX: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

/** 4 colored starting squares on the 52-tile outer loop */
export const SAFE_START_INDICES: readonly number[] = [0, 13, 26, 39] as const;

/** 4 star-marked safe squares (8 steps ahead of each start square) */
export const SAFE_STAR_INDICES: readonly number[] = [8, 21, 34, 47] as const;

/** All 8 safe squares on the 52-tile outer loop */
export const SAFE_OUTER_INDICES: readonly number[] = [0, 8, 13, 21, 26, 34, 39, 47] as const;

export const OUTER_TRACK_LENGTH = 52;
export const MAX_OUTER_PROGRESS = 50;
export const HOME_COLUMN_START_PROGRESS = 51;
export const HOME_COLUMN_END_PROGRESS = 55;
export const HOME_PROGRESS = 56;
export const QUICK_MODE_DURATION_SECONDS = 300;

export const POINTS_PER_TILE = 1;
export const POINTS_PER_CAPTURE = 20;
export const POINTS_PER_HOME = 50;

/**
 * Standard 15×15 Ludo board 52-tile outer track, clockwise starting at Red's start tile (6, 1).
 */
export const OUTER_TRACK_COORDS: readonly BoardCoord[] = [
  // 0..4: Red arm top row moving right
  { row: 6, col: 1 }, // 0 - Red Start (SAFE)
  { row: 6, col: 2 }, // 1
  { row: 6, col: 3 }, // 2
  { row: 6, col: 4 }, // 3
  { row: 6, col: 5 }, // 4
  // 5..10: Top arm left col moving up
  { row: 5, col: 6 }, // 5
  { row: 4, col: 6 }, // 6
  { row: 3, col: 6 }, // 7
  { row: 2, col: 6 }, // 8 - Star Safe
  { row: 1, col: 6 }, // 9
  { row: 0, col: 6 }, // 10
  // 11: Top center (Green home entry turn)
  { row: 0, col: 7 }, // 11
  // 12..17: Top arm right col moving down
  { row: 0, col: 8 }, // 12
  { row: 1, col: 8 }, // 13 - Green Start (SAFE)
  { row: 2, col: 8 }, // 14
  { row: 3, col: 8 }, // 15
  { row: 4, col: 8 }, // 16
  { row: 5, col: 8 }, // 17
  // 18..23: Right arm top row moving right
  { row: 6, col: 9 }, // 18
  { row: 6, col: 10 }, // 19
  { row: 6, col: 11 }, // 20
  { row: 6, col: 12 }, // 21 - Star Safe
  { row: 6, col: 13 }, // 22
  { row: 6, col: 14 }, // 23
  // 24: Right center (Yellow home entry turn)
  { row: 7, col: 14 }, // 24
  // 25..30: Right arm bottom row moving left
  { row: 8, col: 14 }, // 25
  { row: 8, col: 13 }, // 26 - Yellow Start (SAFE)
  { row: 8, col: 12 }, // 27
  { row: 8, col: 11 }, // 28
  { row: 8, col: 10 }, // 29
  { row: 8, col: 9 }, // 30
  // 31..36: Bottom arm right col moving down
  { row: 9, col: 8 }, // 31
  { row: 10, col: 8 }, // 32
  { row: 11, col: 8 }, // 33
  { row: 12, col: 8 }, // 34 - Star Safe
  { row: 13, col: 8 }, // 35
  { row: 14, col: 8 }, // 36
  // 37: Bottom center (Blue home entry turn)
  { row: 14, col: 7 }, // 37
  // 38..43: Bottom arm left col moving up
  { row: 14, col: 6 }, // 38
  { row: 13, col: 6 }, // 39 - Blue Start (SAFE)
  { row: 12, col: 6 }, // 40
  { row: 11, col: 6 }, // 41
  { row: 10, col: 6 }, // 42
  { row: 9, col: 6 }, // 43
  // 44..49: Left arm bottom row moving left
  { row: 8, col: 5 }, // 44
  { row: 8, col: 4 }, // 45
  { row: 8, col: 3 }, // 46
  { row: 8, col: 2 }, // 47 - Star Safe
  { row: 8, col: 1 }, // 48
  { row: 8, col: 0 }, // 49
  // 50..51: Left center (Red home entry turn) & corner
  { row: 7, col: 0 }, // 50
  { row: 6, col: 0 }, // 51
] as const;

export const HOME_COLUMN_COORDS: Record<PlayerColor, readonly BoardCoord[]> = {
  red: [
    { row: 7, col: 1 },
    { row: 7, col: 2 },
    { row: 7, col: 3 },
    { row: 7, col: 4 },
    { row: 7, col: 5 },
  ],
  green: [
    { row: 1, col: 7 },
    { row: 2, col: 7 },
    { row: 3, col: 7 },
    { row: 4, col: 7 },
    { row: 5, col: 7 },
  ],
  yellow: [
    { row: 7, col: 13 },
    { row: 7, col: 12 },
    { row: 7, col: 11 },
    { row: 7, col: 10 },
    { row: 7, col: 9 },
  ],
  blue: [
    { row: 13, col: 7 },
    { row: 12, col: 7 },
    { row: 11, col: 7 },
    { row: 10, col: 7 },
    { row: 9, col: 7 },
  ],
};

/** Center triangle visual resting positions (in 0..15 continuous grid coordinates) */
export const HOME_TRIANGLE_ANCHORS: Record<PlayerColor, BoardCoord> = {
  red: { row: 7.5, col: 6.65 },
  green: { row: 6.65, col: 7.5 },
  yellow: { row: 7.5, col: 8.35 },
  blue: { row: 8.35, col: 7.5 },
};

/** Yard token slot centers in 0..15 continuous grid coordinates (4 slots per yard) */
export const YARD_SLOT_ANCHORS: Record<PlayerColor, readonly BoardCoord[]> = {
  red: [
    { row: 2.05, col: 2.05 },
    { row: 2.05, col: 3.95 },
    { row: 3.95, col: 2.05 },
    { row: 3.95, col: 3.95 },
  ],
  green: [
    { row: 2.05, col: 11.05 },
    { row: 2.05, col: 12.95 },
    { row: 3.95, col: 11.05 },
    { row: 3.95, col: 12.95 },
  ],
  yellow: [
    { row: 11.05, col: 11.05 },
    { row: 11.05, col: 12.95 },
    { row: 12.95, col: 11.05 },
    { row: 12.95, col: 12.95 },
  ],
  blue: [
    { row: 11.05, col: 2.05 },
    { row: 11.05, col: 3.95 },
    { row: 12.95, col: 2.05 },
    { row: 12.95, col: 3.95 },
  ],
};

export const COLOR_LABELS: Record<PlayerColor, string> = {
  red: 'Red',
  green: 'Green',
  yellow: 'Yellow',
  blue: 'Blue',
};

/**
 * Picks active player colors in clockwise turn order.
 * For 2-player matches, always places players in diagonally opposite corners
 * (Red & Yellow, or Green & Blue).
 */
export function getColorsForMatch(
  playerCount: 2 | 3 | 4,
  primaryColor: PlayerColor
): PlayerColor[] {
  if (playerCount === 2) {
    return [primaryColor, OPPOSITE_COLOR[primaryColor]];
  }
  const startIdx = CLOCKWISE_COLORS.indexOf(primaryColor);
  const ordered: PlayerColor[] = [];
  for (let i = 0; i < playerCount; i++) {
    ordered.push(CLOCKWISE_COLORS[(startIdx + i) % 4]);
  }
  return ordered;
}

/** Converts a token's outer-track progress (0..50) to global 0..51 index; null if not on outer track. */
export function getGlobalOuterIndex(color: PlayerColor, progress: number): number | null {
  if (progress < 0 || progress > MAX_OUTER_PROGRESS) return null;
  return (COLOR_START_INDEX[color] + progress) % OUTER_TRACK_LENGTH;
}

export function isSafeOuterIndex(globalIndex: number): boolean {
  return SAFE_OUTER_INDICES.includes(globalIndex);
}

export function isStarOuterIndex(globalIndex: number): boolean {
  return SAFE_STAR_INDICES.includes(globalIndex);
}

export function isTokenOnSafeTile(color: PlayerColor, progress: number): boolean {
  if (progress < 0 || progress >= HOME_COLUMN_START_PROGRESS) return true;
  const globalIndex = getGlobalOuterIndex(color, progress);
  return globalIndex !== null && isSafeOuterIndex(globalIndex);
}

/** Returns continuous (row, col) center in [0..15] grid space for rendering a token. */
export function getTokenAnchorCoord(
  color: PlayerColor,
  slotIndex: number,
  progress: number
): BoardCoord {
  if (progress === -1) {
    const slots = YARD_SLOT_ANCHORS[color];
    return slots[slotIndex % slots.length];
  }
  if (progress >= 0 && progress <= MAX_OUTER_PROGRESS) {
    const globalIndex = getGlobalOuterIndex(color, progress)!;
    const cell = OUTER_TRACK_COORDS[globalIndex];
    return { row: cell.row + 0.5, col: cell.col + 0.5 };
  }
  if (progress >= HOME_COLUMN_START_PROGRESS && progress <= HOME_COLUMN_END_PROGRESS) {
    const cell = HOME_COLUMN_COORDS[color][progress - HOME_COLUMN_START_PROGRESS];
    return { row: cell.row + 0.5, col: cell.col + 0.5 };
  }
  return HOME_TRIANGLE_ANCHORS[color];
}

export function getCurrentPlayerColor(state: MatchState): PlayerColor {
  return state.turnOrder[state.currentTurnIndex];
}

const DEFAULT_BOT_AVATARS = ['fox', 'comet', 'knight', 'gem', 'bolt', 'star', 'dice'] as const;
export type DiceRng = () => number;

const UINT32_RANGE = 0x1_0000_0000;

function clampRandomUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1 - Number.EPSILON, value));
}

/** Uniform integer sampling with rejection to avoid modulo bias; Math.random is a safe fallback. */
function secureRandomInt(maxExclusive: number): number {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    try {
      const limit = Math.floor(UINT32_RANGE / maxExclusive) * maxExclusive;
      const sample = new Uint32Array(1);
      let value: number;
      do {
        cryptoApi.getRandomValues(sample);
        value = sample[0];
      } while (value >= limit);
      return value % maxExclusive;
    } catch {
      return Math.floor(Math.random() * maxExclusive);
    }
  }
  return Math.floor(Math.random() * maxExclusive);
}

function secureRandomUnit(): number {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    try {
      const sample = new Uint32Array(1);
      cryptoApi.getRandomValues(sample);
      return sample[0] / UINT32_RANGE;
    } catch {
      return Math.random();
    }
  }
  return Math.random();
}

export function createMatchState(config: MatchConfig, nowMs: number = Date.now()): MatchState {
  const turnOrder = getColorsForMatch(config.playerCount, config.humanColor);
  const tokensPerPlayer: 2 | 4 = config.speed === 'quick_5m' ? 2 : 4;

  const players: Record<PlayerColor, PlayerState | null> = {
    red: null,
    green: null,
    yellow: null,
    blue: null,
  };

  const tokens: TokenState[] = [];
  let botCounter = 0;

  turnOrder.forEach((color, idx) => {
    const isHumanSlot = config.mode === 'pass_and_play' || idx === 0;
    const isBot = !isHumanSlot;

    let name: string;
    let avatarId: string;

    if (idx === 0) {
      name =
        config.localPlayerNames?.[0]?.trim() ||
        config.humanName.trim() ||
        `Player 1`;
      avatarId = config.humanAvatarId || 'crown';
    } else if (config.mode === 'pass_and_play') {
      name = config.localPlayerNames?.[idx]?.trim() || `Player ${idx + 1}`;
      avatarId = DEFAULT_BOT_AVATARS[(idx - 1) % DEFAULT_BOT_AVATARS.length];
    } else {
      name = config.botNames?.[botCounter]?.trim() || `Bot ${botCounter + 1}`;
      avatarId = DEFAULT_BOT_AVATARS[botCounter % DEFAULT_BOT_AVATARS.length];
      botCounter += 1;
    }

    players[color] = {
      color,
      name,
      avatarId,
      isBot,
      turnsWithoutSix: 0,
      stats: {
        captures: 0,
        sixesRolled: 0,
        tilesMoved: 0,
        tokensHome: 0,
        score: 0,
      },
    };

    for (let slot = 0; slot < tokensPerPlayer; slot++) {
      tokens.push({
        id: `${color}-${slot}`,
        color,
        slotIndex: slot,
        progress: -1,
      });
    }
  });

  const firstColor = turnOrder[0];
  const firstPlayer = players[firstColor]!;

  return {
    matchId: `ludo-${nowMs}-${Math.floor(Math.random() * 10000)}`,
    mode: config.mode,
    speed: config.speed,
    tokensPerPlayer,
    turnOrder,
    currentTurnIndex: 0,
    phase: 'awaiting_roll',
    lastDiceValue: 1,
    diceValue: null,
    consecutiveSixes: 0,
    validMoves: [],
    players,
    tokens,
    remainingSeconds: config.speed === 'quick_5m' ? QUICK_MODE_DURATION_SECONDS : null,
    startedAtMs: nowMs,
    turnNumber: 1,
    lastEvent: {
      type: 'match_started',
      actorColor: firstColor,
      diceValue: null,
      tokenId: null,
      capturedTokenIds: [],
      message: `${firstPlayer.name}'s turn — roll the dice!`,
    },
    result: null,
  };
}

/**
 * Initializes a plain JSON-serializable MatchState from an online room's seat list
 * (supporting any mix of human players and AI bots, using opposite corners for 2P).
 */
export function createOnlineMatchState(
  params: {
    mode: Extract<LudoMode, 'private_room' | 'online_match'>;
    speed: LudoSpeed;
    seats: readonly OnlineSeatInput[];
    matchId?: string;
  },
  nowMs: number = Date.now()
): MatchState {
  const tokensPerPlayer: 2 | 4 = params.speed === 'quick_5m' ? 2 : 4;
  const players: Record<PlayerColor, PlayerState | null> = {
    red: null,
    green: null,
    yellow: null,
    blue: null,
  };
  const turnOrder: PlayerColor[] = [];
  const tokens: TokenState[] = [];

  params.seats.forEach((seat, idx) => {
    if (players[seat.color]) return;
    turnOrder.push(seat.color);
    players[seat.color] = {
      color: seat.color,
      name: seat.name.trim() || `Player ${idx + 1}`,
      avatarId: seat.avatarId || DEFAULT_BOT_AVATARS[idx % DEFAULT_BOT_AVATARS.length],
      isBot: seat.isBot,
      turnsWithoutSix: 0,
      stats: {
        captures: 0,
        sixesRolled: 0,
        tilesMoved: 0,
        tokensHome: 0,
        score: 0,
      },
    };

    for (let slot = 0; slot < tokensPerPlayer; slot++) {
      tokens.push({
        id: `${seat.color}-${slot}`,
        color: seat.color,
        slotIndex: slot,
        progress: -1,
      });
    }
  });

  const firstColor = turnOrder[0] ?? 'red';
  const firstPlayer = players[firstColor]!;

  return {
    matchId: params.matchId ?? `ludo-${nowMs}-${Math.floor(Math.random() * 10000)}`,
    mode: params.mode,
    speed: params.speed,
    tokensPerPlayer,
    turnOrder,
    currentTurnIndex: 0,
    phase: 'awaiting_roll',
    lastDiceValue: 1,
    diceValue: null,
    consecutiveSixes: 0,
    validMoves: [],
    players,
    tokens,
    remainingSeconds: params.speed === 'quick_5m' ? QUICK_MODE_DURATION_SECONDS : null,
    startedAtMs: nowMs,
    turnNumber: 1,
    lastEvent: {
      type: 'match_started',
      actorColor: firstColor,
      diceValue: null,
      tokenId: null,
      capturedTokenIds: [],
      message: `${firstPlayer.name}'s turn — roll the dice!`,
    },
    result: null,
  };
}

/** Computes Quick 5-Minute remaining seconds from a shared server clock timestamp. */
export function computeQuickRemainingSeconds(startedAtMs: number, nowMs: number): number {
  const elapsedSeconds = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  return Math.max(0, QUICK_MODE_DURATION_SECONDS - elapsedSeconds);
}

/** Computes all legal moves for a color given a dice roll (1..6). Pure & deterministic. */
export function getValidMoves(
  tokens: readonly TokenState[],
  color: PlayerColor,
  diceValue: number
): MoveOption[] {
  if (diceValue < 1 || diceValue > 6) return [];

  const myTokens = tokens.filter((t) => t.color === color);
  const moves: MoveOption[] = [];

  for (const token of myTokens) {
    // Already Home
    if (token.progress >= HOME_PROGRESS) continue;

    // In Home Yard — requires exact 6 to enter starting tile
    if (token.progress === -1) {
      if (diceValue !== 6) continue;
      const toProgress = 0;
      const startGlobal = getGlobalOuterIndex(color, toProgress)!;
      // Start squares are always safe, so no captures occur when exiting Home Yard
      moves.push({
        tokenId: token.id,
        color,
        fromProgress: -1,
        toProgress,
        steps: 1,
        capturesTokenIds: [],
        reachesHome: false,
        unlocksFromYard: true,
        landsOnSafeTile: isSafeOuterIndex(startGlobal),
        landsOnStarTile: isStarOuterIndex(startGlobal),
        pathProgress: [0],
      });
      continue;
    }

    // On outer track or Home Column — exact roll required for Home (56)
    const toProgress = token.progress + diceValue;
    if (toProgress > HOME_PROGRESS) continue;

    const pathProgress: number[] = [];
    for (let p = token.progress + 1; p <= toProgress; p++) {
      pathProgress.push(p);
    }

    const reachesHome = toProgress === HOME_PROGRESS;
    let capturesTokenIds: string[] = [];
    let landsOnSafeTile = true;
    let landsOnStarTile = false;

    if (toProgress <= MAX_OUTER_PROGRESS) {
      const destGlobal = getGlobalOuterIndex(color, toProgress)!;
      landsOnSafeTile = isSafeOuterIndex(destGlobal);
      landsOnStarTile = isStarOuterIndex(destGlobal);

      if (!landsOnSafeTile) {
        capturesTokenIds = tokens
          .filter((other) => {
            if (other.color === color) return false;
            if (other.progress < 0 || other.progress > MAX_OUTER_PROGRESS) return false;
            return getGlobalOuterIndex(other.color, other.progress) === destGlobal;
          })
          .map((t) => t.id);
      }
    }

    moves.push({
      tokenId: token.id,
      color,
      fromProgress: token.progress,
      toProgress,
      steps: diceValue,
      capturesTokenIds,
      reachesHome,
      unlocksFromYard: false,
      landsOnSafeTile,
      landsOnStarTile,
      pathProgress,
    });
  }

  return moves;
}

/**
 * Returns the single MoveOption to auto-move when either:
 * - There is exactly 1 legal move, OR
 * - All legal moves belong to identically positioned tokens (e.g., all in Home Yard or stacked on same tile).
 */
export function getAutoMoveOption(validMoves: readonly MoveOption[]): MoveOption | null {
  if (validMoves.length === 0) return null;
  if (validMoves.length === 1) return validMoves[0];
  const firstFrom = validMoves[0].fromProgress;
  const allIdentical = validMoves.every((m) => m.fromProgress === firstFrom);
  return allIdentical ? validMoves[0] : null;
}

function clonePlayers(
  players: Record<PlayerColor, PlayerState | null>
): Record<PlayerColor, PlayerState | null> {
  return {
    red: players.red ? { ...players.red, stats: { ...players.red.stats } } : null,
    green: players.green ? { ...players.green, stats: { ...players.green.stats } } : null,
    yellow: players.yellow ? { ...players.yellow, stats: { ...players.yellow.stats } } : null,
    blue: players.blue ? { ...players.blue, stats: { ...players.blue.stats } } : null,
  };
}

export function rollRandomDice(rng?: DiceRng): number {
  return rng ? Math.floor(clampRandomUnit(rng()) * 6) + 1 : secureRandomInt(6) + 1;
}

/** Returns the per-player six probability before any same-turn protection override. */
export function getSixProbability(state: MatchState, color: PlayerColor): number {
  const player = state.players[color];
  if (!player) return 1 / 6;

  const playerTokens = state.tokens.filter((token) => token.color === color);
  const lockedInYard = playerTokens.length > 0 && playerTokens.every((token) => token.progress === -1);
  const missed = player.turnsWithoutSix;

  if (lockedInYard) {
    if (missed <= 1) return 0.25;
    if (missed === 2) return 0.35;
    if (missed === 3) return 0.5;
    return 1;
  }

  if (missed < 4) return 1 / 6;
  return Math.min(0.4, 1 / 6 + (missed - 3) * 0.05);
}

/** Rolls with symmetric bad-luck protection; injected RNG values make tests deterministic. */
export function rollFairDice(state: MatchState, rng?: DiceRng): number {
  const color = getCurrentPlayerColor(state);
  const chance = getSixProbability(state, color);

  // Never boost after a six earlier in the same turn (including a bonus roll).
  if (state.consecutiveSixes > 0) return rollRandomDice(rng);
  if (chance <= 1 / 6) return rollRandomDice(rng);
  if (chance >= 1) return 6;

  const unit = rng ? clampRandomUnit(rng()) : secureRandomUnit();
  if (unit < chance) return 6;

  // Conditional 1–5 results remain equally likely.
  return rng ? Math.floor(clampRandomUnit(rng()) * 5) + 1 : secureRandomInt(5) + 1;
}

/**
 * Applies a dice roll (1..6) to the current player's turn.
 * Handles:
 * - Three consecutive 6s rule (forfeits ONLY the 3rd roll; moves from first two 6s remain)
 * - Zero legal moves detection (sets phase='no_valid_moves' for UI toast + 1s auto-advance)
 * - Normal valid move computation (sets phase='awaiting_move')
 */
export function applyDiceRoll(state: MatchState, diceValue: number): MatchState {
  if (state.phase !== 'awaiting_roll' || state.result !== null) {
    return state;
  }
  if (diceValue < 1 || diceValue > 6) {
    throw new Error(`Invalid dice value: ${diceValue}`);
  }

  const currentColor = getCurrentPlayerColor(state);
  const nextPlayers = clonePlayers(state.players);
  const actor = nextPlayers[currentColor]!;

  let nextConsecutiveSixes = state.consecutiveSixes;
  if (diceValue === 6) {
    actor.stats.sixesRolled += 1;
    actor.turnsWithoutSix = 0;
    nextConsecutiveSixes += 1;
  } else {
    actor.turnsWithoutSix += 1;
    nextConsecutiveSixes = 0;
  }

  // Rule: Third consecutive 6 immediately forfeits ONLY this 3rd roll and ends the turn.
  if (nextConsecutiveSixes >= 3) {
    return {
      ...state,
      players: nextPlayers,
      lastDiceValue: diceValue,
      diceValue,
      consecutiveSixes: nextConsecutiveSixes,
      validMoves: [],
      phase: 'three_sixes_forfeit',
      lastEvent: {
        type: 'three_sixes_forfeit',
        actorColor: currentColor,
        diceValue,
        tokenId: null,
        capturedTokenIds: [],
        message: `${actor.name} rolled three 6s in a row — 3rd roll forfeited!`,
      },
    };
  }

  const validMoves = getValidMoves(state.tokens, currentColor, diceValue);

  if (validMoves.length === 0) {
    return {
      ...state,
      players: nextPlayers,
      lastDiceValue: diceValue,
      diceValue,
      consecutiveSixes: nextConsecutiveSixes,
      validMoves: [],
      phase: 'no_valid_moves',
      lastEvent: {
        type: 'no_valid_moves',
        actorColor: currentColor,
        diceValue,
        tokenId: null,
        capturedTokenIds: [],
        message: 'No valid moves',
      },
    };
  }

  return {
    ...state,
    players: nextPlayers,
    lastDiceValue: diceValue,
    diceValue,
    consecutiveSixes: nextConsecutiveSixes,
    validMoves,
    phase: 'awaiting_move',
    lastEvent: {
      type: 'dice_rolled',
      actorColor: currentColor,
      diceValue,
      tokenId: null,
      capturedTokenIds: [],
      message: `${actor.name} rolled a ${diceValue}`,
    },
  };
}

/**
 * Advances to the next player after 'no_valid_moves' or 'three_sixes_forfeit'.
 */
export function advanceTurnAfterSkip(state: MatchState): MatchState {
  if (state.phase !== 'no_valid_moves' && state.phase !== 'three_sixes_forfeit') {
    return state;
  }
  const nextTurnIndex = (state.currentTurnIndex + 1) % state.turnOrder.length;
  const nextColor = state.turnOrder[nextTurnIndex];
  const nextPlayer = state.players[nextColor]!;

  return {
    ...state,
    currentTurnIndex: nextTurnIndex,
    phase: 'awaiting_roll',
    diceValue: null,
    consecutiveSixes: 0,
    validMoves: [],
    turnNumber: state.turnNumber + 1,
    lastEvent: {
      type: 'dice_rolled',
      actorColor: nextColor,
      diceValue: null,
      tokenId: null,
      capturedTokenIds: [],
      message: `${nextPlayer.name}'s turn`,
    },
  };
}

/** Ranks active players by score, then tokensHome, then captures (descending). */
export function rankPlayers(state: MatchState): PlayerColor[] {
  return [...state.turnOrder].sort((a, b) => {
    const pa = state.players[a]!.stats;
    const pb = state.players[b]!.stats;
    if (pb.score !== pa.score) return pb.score - pa.score;
    if (pb.tokensHome !== pa.tokensHome) return pb.tokensHome - pa.tokensHome;
    if (pb.captures !== pa.captures) return pb.captures - pa.captures;
    return state.turnOrder.indexOf(a) - state.turnOrder.indexOf(b);
  });
}

/**
 * Executes a legal token move.
 * Handles:
 * - Token progress update & points (+1/tile, +20/capture, +50/home)
 * - Capturing opponent tokens back to Home Yard
 * - Checking immediate victory (all tokens Home)
 * - Bonus roll (on 6, capture, or reaching Home)
 */
export function applyMove(state: MatchState, tokenId: string): MatchState {
  if (state.phase !== 'awaiting_move' || state.result !== null || state.diceValue === null) {
    return state;
  }

  const move = state.validMoves.find((m) => m.tokenId === tokenId);
  if (!move) {
    return state;
  }

  const currentColor = getCurrentPlayerColor(state);
  const nextPlayers = clonePlayers(state.players);
  const actor = nextPlayers[currentColor]!;
  const capturedIds = move.capturesTokenIds;

  const nextTokens = state.tokens.map((t) => {
    if (t.id === move.tokenId) {
      return { ...t, progress: move.toProgress };
    }
    if (capturedIds.includes(t.id)) {
      return { ...t, progress: -1 };
    }
    return { ...t };
  });

  // Update stats & points
  actor.stats.tilesMoved += move.steps;
  actor.stats.score += move.steps * POINTS_PER_TILE;

  if (capturedIds.length > 0) {
    actor.stats.captures += capturedIds.length;
    actor.stats.score += capturedIds.length * POINTS_PER_CAPTURE;
  }

  if (move.reachesHome) {
    actor.stats.tokensHome += 1;
    actor.stats.score += POINTS_PER_HOME;
  }

  // Check win: all tokens Home
  const allHome = actor.stats.tokensHome >= state.tokensPerPlayer;
  if (allHome) {
    const tempState: MatchState = {
      ...state,
      players: nextPlayers,
      tokens: nextTokens,
    };
    const otherRanked = rankPlayers(tempState).filter((c) => c !== currentColor);
    const result: MatchResult = {
      winnerColor: currentColor,
      isDraw: false,
      tiedColors: [],
      reason: 'all_tokens_home',
      rankings: [currentColor, ...otherRanked],
    };

    return {
      ...tempState,
      phase: 'finished',
      validMoves: [],
      result,
      lastEvent: {
        type: 'match_won',
        actorColor: currentColor,
        diceValue: state.diceValue,
        tokenId: move.tokenId,
        capturedTokenIds: capturedIds,
        message: `${actor.name} brought all tokens Home and won!`,
      },
    };
  }

  // Bonus roll on rolling 6, capturing, or bringing a token Home
  const earnedBonusRoll =
    state.diceValue === 6 || capturedIds.length > 0 || move.reachesHome;

  const nextTurnIndex = earnedBonusRoll
    ? state.currentTurnIndex
    : (state.currentTurnIndex + 1) % state.turnOrder.length;

  // Keep consecutiveSixes only when the roll itself was a 6
  const nextConsecutiveSixes = state.diceValue === 6 ? state.consecutiveSixes : 0;

  let eventType: MatchState['lastEvent']['type'] = 'token_moved';
  let message = `${actor.name} moved`;

  if (move.reachesHome) {
    eventType = 'token_home';
    message = `${actor.name} reached Home! Bonus roll!`;
  } else if (capturedIds.length > 0) {
    eventType = 'capture';
    message = `${actor.name} captured an opponent! Bonus roll!`;
  } else if (earnedBonusRoll) {
    eventType = 'bonus_roll';
    message = `${actor.name} rolled a 6 — Bonus roll!`;
  } else {
    const nextColor = state.turnOrder[nextTurnIndex];
    message = `${nextPlayers[nextColor]!.name}'s turn`;
  }

  return {
    ...state,
    players: nextPlayers,
    tokens: nextTokens,
    currentTurnIndex: nextTurnIndex,
    phase: 'awaiting_roll',
    diceValue: null,
    consecutiveSixes: nextConsecutiveSixes,
    validMoves: [],
    turnNumber: earnedBonusRoll ? state.turnNumber : state.turnNumber + 1,
    lastEvent: {
      type: eventType,
      actorColor: currentColor,
      diceValue: state.diceValue,
      tokenId: move.tokenId,
      capturedTokenIds: capturedIds,
      message,
    },
  };
}

/**
 * Resolves Quick 5-Minute Mode when the countdown timer hits 0.
 * Tie-breaker order:
 * 1. Highest score
 * 2. Most tokens Home
 * 3. Most captures
 * 4. If still tied -> Draw!
 */
export function resolveTimeExpired(state: MatchState): MatchState {
  if (state.phase === 'finished' || state.result !== null) {
    return state;
  }

  const rankings = rankPlayers(state);
  const topColor = rankings[0];
  const topStats = state.players[topColor]!.stats;

  const tiedColors = rankings.filter((c) => {
    const s = state.players[c]!.stats;
    return (
      s.score === topStats.score &&
      s.tokensHome === topStats.tokensHome &&
      s.captures === topStats.captures
    );
  });

  if (tiedColors.length > 1) {
    return {
      ...state,
      remainingSeconds: 0,
      phase: 'finished',
      validMoves: [],
      result: {
        winnerColor: null,
        isDraw: true,
        tiedColors,
        reason: 'time_expired_draw',
        rankings,
      },
      lastEvent: {
        type: 'match_draw',
        actorColor: null,
        diceValue: null,
        tokenId: null,
        capturedTokenIds: [],
        message: "Time's up! Match ended in a Draw!",
      },
    };
  }

  const winner = state.players[topColor]!;
  return {
    ...state,
    remainingSeconds: 0,
    phase: 'finished',
    validMoves: [],
    result: {
      winnerColor: topColor,
      isDraw: false,
      tiedColors: [],
      reason: 'time_expired',
      rankings,
    },
    lastEvent: {
      type: 'match_won',
      actorColor: topColor,
      diceValue: null,
      tokenId: null,
      capturedTokenIds: [],
      message: `Time's up! ${winner.name} wins with ${winner.stats.score} pts!`,
    },
  };
}

/** Decrements Quick Mode timer by 1 second and resolves match if it reaches 0. */
export function tickQuickTimer(state: MatchState): MatchState {
  if (
    state.speed !== 'quick_5m' ||
    state.remainingSeconds === null ||
    state.phase === 'finished'
  ) {
    return state;
  }
  const nextRemaining = Math.max(0, state.remainingSeconds - 1);
  if (nextRemaining === 0) {
    return resolveTimeExpired({ ...state, remainingSeconds: 0 });
  }
  return {
    ...state,
    remainingSeconds: nextRemaining,
  };
}
