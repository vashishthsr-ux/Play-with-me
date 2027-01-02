import {
  SNAKES_COLOR_LABELS,
  SNAKES_COLOR_ORDER,
  type SnakesColor,
  type SnakesJump,
  type SnakesMatchConfig,
  type SnakesMatchState,
  type SnakesPlayer,
  type SnakesTurnOutcome,
} from './types';

export type DieRng = () => number;

export const LADDERS: readonly SnakesJump[] = [
  { from: 4, to: 14, kind: 'ladder' },
  { from: 9, to: 31, kind: 'ladder' },
  { from: 20, to: 38, kind: 'ladder' },
  { from: 28, to: 84, kind: 'ladder' },
  { from: 40, to: 59, kind: 'ladder' },
  { from: 51, to: 67, kind: 'ladder' },
  { from: 63, to: 81, kind: 'ladder' },
  { from: 71, to: 91, kind: 'ladder' },
] as const;

export const SNAKES: readonly SnakesJump[] = [
  { from: 17, to: 7, kind: 'snake' },
  { from: 54, to: 34, kind: 'snake' },
  { from: 62, to: 19, kind: 'snake' },
  { from: 64, to: 60, kind: 'snake' },
  { from: 87, to: 24, kind: 'snake' },
  { from: 93, to: 73, kind: 'snake' },
  { from: 95, to: 75, kind: 'snake' },
  { from: 99, to: 78, kind: 'snake' },
] as const;

export const ALL_JUMPS: readonly SnakesJump[] = [...LADDERS, ...SNAKES];

const JUMP_BY_FROM: Record<number, SnakesJump> = Object.fromEntries(
  ALL_JUMPS.map((j) => [j.from, j])
);

const BOT_PROFILES: ReadonlyArray<{ name: string; avatarId: string }> = [
  { name: 'Maya', avatarId: 'fox' },
  { name: 'Rohan', avatarId: 'bolt' },
  { name: 'Zara', avatarId: 'gem' },
];

const PASS_AVATARS: Record<SnakesColor, string> = {
  red: 'crown',
  blue: 'bolt',
  green: 'comet',
  yellow: 'star',
};

const UINT32_RANGE = 0x1_0000_0000;
const UNBIASED_SIX_LIMIT = Math.floor(UINT32_RANGE / 6) * 6;

/**
 * Cryptographically fair 1..6 die roll using rejection sampling with Math.random fallback.
 */
export function rollFairDie(customRng?: DieRng): number {
  if (customRng) {
    const raw = customRng();
    const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(1 - Number.EPSILON, raw)) : 0;
    return Math.floor(clamped * 6) + 1;
  }

  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    while (true) {
      cryptoApi.getRandomValues(buf);
      if (buf[0] < UNBIASED_SIX_LIMIT) {
        return (buf[0] % 6) + 1;
      }
    }
  }

  return Math.floor(Math.random() * 6) + 1;
}

export function getJumpAtTile(tile: number): SnakesJump | null {
  return JUMP_BY_FROM[tile] ?? null;
}

/**
 * Maps tile 1..100 onto a classic 10x10 zigzag (boustrophedon) board.
 * Tile 1 is bottom-left (row 9, col 0); tile 100 is top-left (row 0, col 0).
 */
export function tileToGridCoord(tile: number): { row: number; col: number } {
  const clamped = Math.max(1, Math.min(100, Math.floor(tile)));
  const zeroBased = clamped - 1;
  const rowFromBottom = Math.floor(zeroBased / 10);
  const offsetInRow = zeroBased % 10;
  const col = rowFromBottom % 2 === 0 ? offsetInRow : 9 - offsetInRow;
  const row = 9 - rowFromBottom;
  return { row, col };
}

export function getCurrentPlayerColor(state: SnakesMatchState): SnakesColor {
  return state.turnOrder[state.currentTurnIndex] ?? state.turnOrder[0];
}

export function createSnakesMatchState(config: SnakesMatchConfig): SnakesMatchState {
  const turnOrder = SNAKES_COLOR_ORDER.slice(0, config.playerCount);
  const players: Record<SnakesColor, SnakesPlayer | null> = {
    red: null,
    blue: null,
    green: null,
    yellow: null,
  };

  let botCursor = 0;
  turnOrder.forEach((color, idx) => {
    const isHuman = config.mode === 'pass_and_play' || idx === 0;
    if (isHuman) {
      const customName = config.passAndPlayNames?.[color]?.trim();
      const name =
        idx === 0
          ? customName || config.humanName.trim() || 'Player 1'
          : customName || `${SNAKES_COLOR_LABELS[color]} Player`;
      players[color] = {
        color,
        name: name.slice(0, 16),
        avatarId: idx === 0 ? config.humanAvatarId : PASS_AVATARS[color],
        isBot: false,
        tile: 0,
        stats: { laddersClimbed: 0, snakesHit: 0, sixesRolled: 0, rolls: 0 },
      };
    } else {
      const bot = BOT_PROFILES[botCursor % BOT_PROFILES.length];
      botCursor += 1;
      players[color] = {
        color,
        name: `${bot.name} (Bot)`,
        avatarId: bot.avatarId,
        isBot: true,
        tile: 0,
        stats: { laddersClimbed: 0, snakesHit: 0, sixesRolled: 0, rolls: 0 },
      };
    }
  });

  const firstColor = turnOrder[0];
  const firstPlayer = players[firstColor]!;

  return {
    matchId: `snakes-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    config,
    turnOrder,
    currentTurnIndex: 0,
    players,
    lastDiceValue: 1,
    consecutiveSixes: 0,
    phase: 'playing',
    winnerColor: null,
    rankings: [],
    turnNumber: 1,
    lastMessage: `${firstPlayer.name} goes first — tap the dice!`,
  };
}

/**
 * Computes a deterministic turn outcome without mutating state so the UI can animate
 * the dice tumble, square-by-square hops, and ladder/snake glide before committing.
 */
export function resolveSnakesRoll(
  state: SnakesMatchState,
  diceValue: number
): SnakesTurnOutcome {
  const actorColor = getCurrentPlayerColor(state);
  const actor = state.players[actorColor]!;
  const nextPlayerIdx = (state.currentTurnIndex + 1) % state.turnOrder.length;

  // Rule: Third consecutive 6 forfeits ONLY this 3rd roll and ends the turn.
  if (diceValue === 6 && state.consecutiveSixes >= 2) {
    return {
      actorColor,
      diceValue,
      forfeitedThirdSix: true,
      overshotExact: false,
      bouncedBack: false,
      fromTile: actor.tile,
      stepPath: [],
      landedTile: actor.tile,
      jump: null,
      finalTile: actor.tile,
      wonMatch: false,
      grantsBonusRoll: false,
      nextTurnIndex: nextPlayerIdx,
      nextConsecutiveSixes: 0,
      message: `${actor.name} rolled a 3rd 6 — roll forfeited!`,
    };
  }

  const rawTarget = actor.tile + diceValue;
  let stepPath: number[] = [];
  let landedTile = actor.tile;
  let overshotExact = false;
  let bouncedBack = false;

  if (rawTarget <= 100) {
    for (let t = actor.tile + 1; t <= rawTarget; t += 1) {
      stepPath.push(t);
    }
    landedTile = rawTarget;
  } else if (state.config.finishRule === 'exact_100') {
    overshotExact = true;
    stepPath = [];
    landedTile = actor.tile;
  } else {
    // Bounce Back: step up to 100, then reverse for the remaining steps
    bouncedBack = true;
    const overshoot = rawTarget - 100;
    for (let t = actor.tile + 1; t <= 100; t += 1) {
      stepPath.push(t);
    }
    for (let s = 1; s <= overshoot; s += 1) {
      stepPath.push(100 - s);
    }
    landedTile = 100 - overshoot;
  }

  const jump = overshotExact ? null : getJumpAtTile(landedTile);
  const finalTile = jump ? jump.to : landedTile;
  const wonMatch = finalTile === 100;
  const grantsBonusRoll = diceValue === 6 && !wonMatch && !overshotExact;
  const nextTurnIndex = wonMatch
    ? state.currentTurnIndex
    : grantsBonusRoll
      ? state.currentTurnIndex
      : nextPlayerIdx;
  const nextConsecutiveSixes = grantsBonusRoll ? state.consecutiveSixes + 1 : 0;

  let message: string;
  if (wonMatch) {
    message = `${actor.name} reached Tile 100 and won!`;
  } else if (overshotExact) {
    const needed = 100 - actor.tile;
    message = `${actor.name} rolled ${diceValue} (needs ${needed}) — turn skipped.`;
  } else if (jump?.kind === 'ladder') {
    message = `${actor.name} climbed a ladder! ${jump.from} → ${jump.to}`;
  } else if (jump?.kind === 'snake') {
    message = `${actor.name} hit a snake! ${jump.from} → ${jump.to}`;
  } else if (bouncedBack) {
    message = `${actor.name} bounced off 100 to Tile ${finalTile}.`;
  } else if (grantsBonusRoll) {
    message = `${actor.name} rolled a 6 → Tile ${finalTile} (Bonus roll!)`;
  } else {
    message = `${actor.name} moved to Tile ${finalTile}.`;
  }

  return {
    actorColor,
    diceValue,
    forfeitedThirdSix: false,
    overshotExact,
    bouncedBack,
    fromTile: actor.tile,
    stepPath,
    landedTile,
    jump,
    finalTile,
    wonMatch,
    grantsBonusRoll,
    nextTurnIndex,
    nextConsecutiveSixes,
    message,
  };
}

export function computeSnakesRankings(
  turnOrder: SnakesColor[],
  players: Record<SnakesColor, SnakesPlayer | null>,
  winnerColor: SnakesColor | null
): SnakesColor[] {
  return [...turnOrder].sort((a, b) => {
    if (a === winnerColor) return -1;
    if (b === winnerColor) return 1;
    const pa = players[a]!;
    const pb = players[b]!;
    if (pb.tile !== pa.tile) return pb.tile - pa.tile;
    if (pb.stats.laddersClimbed !== pa.stats.laddersClimbed) {
      return pb.stats.laddersClimbed - pa.stats.laddersClimbed;
    }
    return pa.stats.snakesHit - pb.stats.snakesHit;
  });
}

export function applySnakesTurnOutcome(
  state: SnakesMatchState,
  outcome: SnakesTurnOutcome
): SnakesMatchState {
  const actor = state.players[outcome.actorColor]!;
  const updatedActor: SnakesPlayer = {
    ...actor,
    tile: outcome.finalTile,
    stats: {
      rolls: actor.stats.rolls + 1,
      sixesRolled: actor.stats.sixesRolled + (outcome.diceValue === 6 ? 1 : 0),
      laddersClimbed: actor.stats.laddersClimbed + (outcome.jump?.kind === 'ladder' ? 1 : 0),
      snakesHit: actor.stats.snakesHit + (outcome.jump?.kind === 'snake' ? 1 : 0),
    },
  };

  const nextPlayers: Record<SnakesColor, SnakesPlayer | null> = {
    ...state.players,
    [outcome.actorColor]: updatedActor,
  };

  const winnerColor = outcome.wonMatch ? outcome.actorColor : null;
  const rankings = outcome.wonMatch
    ? computeSnakesRankings(state.turnOrder, nextPlayers, winnerColor)
    : [];

  return {
    ...state,
    players: nextPlayers,
    lastDiceValue: outcome.diceValue,
    consecutiveSixes: outcome.nextConsecutiveSixes,
    currentTurnIndex: outcome.nextTurnIndex,
    phase: outcome.wonMatch ? 'finished' : 'playing',
    winnerColor,
    rankings,
    turnNumber: state.turnNumber + 1,
    lastMessage: outcome.message,
  };
}
