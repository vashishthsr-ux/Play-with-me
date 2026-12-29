import {
  getGlobalOuterIndex,
  isSafeOuterIndex,
  MAX_OUTER_PROGRESS,
  OUTER_TRACK_LENGTH,
} from './engine';
import type { MatchState, MoveOption, PlayerColor, TokenState } from './types';

export const CASUAL_BOT_NAMES: readonly string[] = [
  'Maya',
  'Liam',
  'Zara',
  'Noah',
  'Priya',
  'Leo',
  'Chloe',
  'Arjun',
  'Sofia',
  'Owen',
  'Nadia',
  'Sam',
] as const;

/** Picks distinct casual bot names for a match. */
export function pickBotNames(count: number, excludeName = ''): string[] {
  const lowerExclude = excludeName.trim().toLowerCase();
  const pool = CASUAL_BOT_NAMES.filter((n) => n.toLowerCase() !== lowerExclude);
  // Fisher-Yates shuffle on copy
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
}

/** Realistic casual bot thinking delay between 0.8s and 1.4s. */
export function getBotThinkDelayMs(rng: () => number = Math.random): number {
  return Math.round(800 + rng() * 600);
}

/**
 * Checks if a token at (color, progress) is in immediate capture danger:
 * i.e. sitting on a NON-safe outer square with at least one opponent token
 * 1 to 6 tiles behind it on the outer track.
 */
export function isPositionInDanger(
  tokens: readonly TokenState[],
  color: PlayerColor,
  progress: number
): boolean {
  if (progress < 0 || progress > MAX_OUTER_PROGRESS) return false;
  const targetGlobal = getGlobalOuterIndex(color, progress);
  if (targetGlobal === null || isSafeOuterIndex(targetGlobal)) return false;

  for (const other of tokens) {
    if (other.color === color) continue;
    if (other.progress < 0 || other.progress > MAX_OUTER_PROGRESS) continue;

    const otherGlobal = getGlobalOuterIndex(other.color, other.progress)!;
    const distance = (targetGlobal - otherGlobal + OUTER_TRACK_LENGTH) % OUTER_TRACK_LENGTH;
    // Opponent can reach targetGlobal with a 1..6 roll without overshooting into their own home column
    if (distance >= 1 && distance <= 6 && other.progress + distance <= MAX_OUTER_PROGRESS) {
      return true;
    }
  }

  return false;
}

/**
 * Evaluates a legal MoveOption according to the strict 5-tier priority order:
 * 1. Exact move into Home triangle
 * 2. Capturing an opponent's token
 * 3. Escaping immediate danger or landing on a Safe Star tile
 * 4. Unlocking a token from Home Yard on a 6
 * 5. Advancing the token furthest along the track
 */
export function scoreBotMove(state: MatchState, move: MoveOption): number {
  const { tokens } = state;

  // Tier 1: Exact move into Home triangle
  if (move.reachesHome) {
    return 50_000 + move.fromProgress;
  }

  // Tier 2: Capturing an opponent's token
  if (move.capturesTokenIds.length > 0) {
    const maxVictimProgress = move.capturesTokenIds.reduce((best, id) => {
      const victim = tokens.find((t) => t.id === id);
      return Math.max(best, victim ? victim.progress : 0);
    }, 0);
    return 40_000 + move.capturesTokenIds.length * 100 + maxVictimProgress;
  }

  // Tier 3: Escaping immediate danger OR landing on a Safe Star tile
  const currentlyInDanger = isPositionInDanger(tokens, move.color, move.fromProgress);
  const destinationInDanger = isPositionInDanger(tokens, move.color, move.toProgress);
  const escapesDanger = currentlyInDanger && !destinationInDanger;

  if (escapesDanger || move.landsOnStarTile) {
    let bonus = 0;
    if (escapesDanger && move.landsOnStarTile) bonus += 500;
    else if (escapesDanger) bonus += 300;
    else if (move.landsOnStarTile) bonus += 200;
    return 30_000 + bonus + Math.max(0, move.fromProgress);
  }

  // Tier 4: Unlocking a token from Home Yard on a 6
  if (move.unlocksFromYard) {
    return 20_000;
  }

  // Tier 5: Advancing the token furthest along the track
  // Prefer moves that do not step unnecessarily into danger when equally far,
  // while still strictly prioritizing the token furthest along the track.
  const safetyTieBreak = destinationInDanger ? 0 : 1;
  return 10_000 + move.fromProgress * 10 + safetyTieBreak;
}

/** Selects the highest-priority legal move for the active bot player. */
export function chooseBotMove(state: MatchState): MoveOption | null {
  if (state.validMoves.length === 0) return null;
  if (state.validMoves.length === 1) return state.validMoves[0];

  let bestMove = state.validMoves[0];
  let bestScore = scoreBotMove(state, bestMove);

  for (let i = 1; i < state.validMoves.length; i++) {
    const candidate = state.validMoves[i];
    const score = scoreBotMove(state, candidate);
    if (score > bestScore) {
      bestScore = score;
      bestMove = candidate;
    }
  }

  return bestMove;
}
