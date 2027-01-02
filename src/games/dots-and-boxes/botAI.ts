import {
  countClaimedBoxSides,
  getAdjacentBoxesForEdge,
  getBoxEdgeIds,
  getUnclaimedEdgeIds,
} from './engine';
import type { DotsColor, DotsMatchState, GridSize } from './types';

export type BotRng = () => number;

function pickRandom<T>(items: readonly T[], rng: BotRng): T {
  const idx = Math.floor(Math.max(0, Math.min(0.9999999, rng())) * items.length);
  return items[idx];
}

/**
 * Counts how many boxes an unclaimed edge would immediately complete (0, 1, or 2).
 */
function countImmediateCaptures(
  edges: Record<string, DotsColor | null>,
  candidateEdgeId: string,
  gridSize: GridSize
): number {
  let captures = 0;
  for (const { row, col } of getAdjacentBoxesForEdge(candidateEdgeId, gridSize)) {
    if (countClaimedBoxSides(edges, row, col) === 3) {
      captures += 1;
    }
  }
  return captures;
}

/**
 * Checks if drawing `candidateEdgeId` leaves any adjacent box with 3 claimed sides
 * (handing the next player a free capture).
 */
function createsThreeSidedBox(
  edges: Record<string, DotsColor | null>,
  candidateEdgeId: string,
  gridSize: GridSize
): boolean {
  for (const { row, col } of getAdjacentBoxesForEdge(candidateEdgeId, gridSize)) {
    if (countClaimedBoxSides(edges, row, col) === 2) {
      return true;
    }
  }
  return false;
}

/**
 * Simulates placing a sacrificing edge and greedily sweeping every resulting 3-sided box
 * to measure the total chain length handed to the opponent.
 */
export function simulateOpenedChainLength(
  edges: Record<string, DotsColor | null>,
  sacrificeEdgeId: string,
  gridSize: GridSize
): number {
  const simEdges: Record<string, DotsColor | null> = {
    ...edges,
    [sacrificeEdgeId]: 'red',
  };

  let sweptBoxes = 0;
  let foundForced = true;

  while (foundForced) {
    foundForced = false;
    for (let r = 0; r < gridSize; r += 1) {
      for (let c = 0; c < gridSize; c += 1) {
        if (countClaimedBoxSides(simEdges, r, c) === 3) {
          const boxEdges = getBoxEdgeIds(r, c);
          const missing = boxEdges.find((e) => simEdges[e] === null);
          if (missing) {
            simEdges[missing] = 'blue';
            // Count every box completed by filling this forced edge (handles 2-box chain closures)
            for (const adj of getAdjacentBoxesForEdge(missing, gridSize)) {
              if (countClaimedBoxSides(simEdges, adj.row, adj.col) === 4) {
                sweptBoxes += 1;
              }
            }
            foundForced = true;
          }
        }
      }
    }
  }

  return sweptBoxes;
}

/**
 * Selects the next edge for a bot player according to configured difficulty:
 * - Easy: captures any free box immediately, otherwise picks randomly.
 * - Smart: grabs 2-box captures first, then 1-box captures, then safe edges (avoiding
 *   creating a 3-sided box), and when forced to sacrifice simulates and opens the shortest chain.
 */
export function chooseDotsBotEdge(
  state: DotsMatchState,
  rng: BotRng = Math.random
): string | null {
  const unclaimed = getUnclaimedEdgeIds(state);
  if (unclaimed.length === 0) return null;

  const { gridSize, botDifficulty } = state.config;
  const doubleCaptures: string[] = [];
  const singleCaptures: string[] = [];

  for (const id of unclaimed) {
    const cap = countImmediateCaptures(state.edges, id, gridSize);
    if (cap >= 2) doubleCaptures.push(id);
    else if (cap === 1) singleCaptures.push(id);
  }

  // Both Easy and Smart immediately claim free boxes (prioritizing double captures)
  if (doubleCaptures.length > 0) return pickRandom(doubleCaptures, rng);
  if (singleCaptures.length > 0) return pickRandom(singleCaptures, rng);

  if (botDifficulty === 'easy') {
    return pickRandom(unclaimed, rng);
  }

  // Smart Bot: prefer safe edges that do NOT create a 3-sided box
  const safeEdges = unclaimed.filter((id) => !createsThreeSidedBox(state.edges, id, gridSize));
  if (safeEdges.length > 0) {
    // Slightly prefer edges touching 0-sided boxes to preserve safe play space longer
    const bestSafe = safeEdges.filter((id) =>
      getAdjacentBoxesForEdge(id, gridSize).every(
        ({ row, col }) => countClaimedBoxSides(state.edges, row, col) === 0
      )
    );
    return pickRandom(bestSafe.length > 0 ? bestSafe : safeEdges, rng);
  }

  // Forced endgame sacrifice: simulate each edge and open the shortest chain
  let bestChainLen = Number.POSITIVE_INFINITY;
  let shortestSacrifices: string[] = [];

  for (const id of unclaimed) {
    const chainLen = simulateOpenedChainLength(state.edges, id, gridSize);
    if (chainLen < bestChainLen) {
      bestChainLen = chainLen;
      shortestSacrifices = [id];
    } else if (chainLen === bestChainLen) {
      shortestSacrifices.push(id);
    }
  }

  return pickRandom(shortestSacrifices, rng);
}
