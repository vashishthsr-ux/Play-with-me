import {
  DOTS_COLOR_LABELS,
  DOTS_COLOR_ORDER,
  type DotsColor,
  type DotsMatchConfig,
  type DotsMatchResult,
  type DotsMatchState,
  type DotsMoveOutcome,
  type DotsPlayer,
  type EdgeOrientation,
  type GridSize,
  type ParsedEdge,
} from './types';

const BOT_PROFILES: ReadonlyArray<{ name: string; avatarId: string }> = [
  { name: 'Maya', avatarId: 'fox' },
  { name: 'Rohan', avatarId: 'bolt' },
  { name: 'Zara', avatarId: 'gem' },
];

const PASS_AVATARS: Record<DotsColor, string> = {
  red: 'crown',
  blue: 'bolt',
  green: 'comet',
  yellow: 'star',
};

export function edgeId(orientation: EdgeOrientation, row: number, col: number): string {
  return `${orientation}:${row}:${col}`;
}

export function boxId(row: number, col: number): string {
  return `b:${row}:${col}`;
}

export function parseEdgeId(id: string): ParsedEdge | null {
  const parts = id.split(':');
  if (parts.length !== 3) return null;
  const orientation = parts[0];
  if (orientation !== 'h' && orientation !== 'v') return null;
  const row = Number(parts[1]);
  const col = Number(parts[2]);
  if (!Number.isInteger(row) || !Number.isInteger(col)) return null;
  return { orientation, row, col };
}

export function getAllEdgeIds(gridSize: GridSize): string[] {
  const ids: string[] = [];
  // Horizontal edges: (gridSize + 1) rows x gridSize cols
  for (let r = 0; r <= gridSize; r += 1) {
    for (let c = 0; c < gridSize; c += 1) {
      ids.push(edgeId('h', r, c));
    }
  }
  // Vertical edges: gridSize rows x (gridSize + 1) cols
  for (let r = 0; r < gridSize; r += 1) {
    for (let c = 0; c <= gridSize; c += 1) {
      ids.push(edgeId('v', r, c));
    }
  }
  return ids;
}

export function getBoxEdgeIds(row: number, col: number): [string, string, string, string] {
  return [
    edgeId('h', row, col),
    edgeId('h', row + 1, col),
    edgeId('v', row, col),
    edgeId('v', row, col + 1),
  ];
}

export function getAdjacentBoxesForEdge(
  id: string,
  gridSize: GridSize
): Array<{ row: number; col: number }> {
  const parsed = parseEdgeId(id);
  if (!parsed) return [];
  const boxes: Array<{ row: number; col: number }> = [];

  if (parsed.orientation === 'h') {
    if (parsed.row > 0) boxes.push({ row: parsed.row - 1, col: parsed.col });
    if (parsed.row < gridSize) boxes.push({ row: parsed.row, col: parsed.col });
  } else {
    if (parsed.col > 0) boxes.push({ row: parsed.row, col: parsed.col - 1 });
    if (parsed.col < gridSize) boxes.push({ row: parsed.row, col: parsed.col });
  }

  return boxes;
}

export function countClaimedBoxSides(
  edges: Record<string, DotsColor | null>,
  row: number,
  col: number
): number {
  const [top, bottom, left, right] = getBoxEdgeIds(row, col);
  let count = 0;
  if (edges[top]) count += 1;
  if (edges[bottom]) count += 1;
  if (edges[left]) count += 1;
  if (edges[right]) count += 1;
  return count;
}

export function getUnclaimedEdgeIds(state: DotsMatchState): string[] {
  return Object.keys(state.edges).filter((id) => state.edges[id] === null);
}

export function getCurrentDotsColor(state: DotsMatchState): DotsColor {
  return state.turnOrder[state.currentTurnIndex] ?? state.turnOrder[0];
}

export function getPlayerInitials(name: string): string {
  const clean = name.replace(/\(Bot\)/i, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
  }
  const single = words[0] ?? 'P';
  if (single.length >= 2) {
    return single.slice(0, 2).toUpperCase();
  }
  return single.toUpperCase();
}

export function createDotsMatchState(config: DotsMatchConfig): DotsMatchState {
  const turnOrder = DOTS_COLOR_ORDER.slice(0, config.playerCount);
  const players: Record<DotsColor, DotsPlayer | null> = {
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
          : customName || `${DOTS_COLOR_LABELS[color]} Player`;
      const trimmed = name.slice(0, 16);
      players[color] = {
        color,
        name: trimmed,
        initials: getPlayerInitials(trimmed),
        avatarId: idx === 0 ? config.humanAvatarId : PASS_AVATARS[color],
        isBot: false,
        score: 0,
        currentStreak: 0,
        bestStreak: 0,
      };
    } else {
      const bot = BOT_PROFILES[botCursor % BOT_PROFILES.length];
      botCursor += 1;
      const label = `${bot.name} (Bot)`;
      players[color] = {
        color,
        name: label,
        initials: getPlayerInitials(bot.name),
        avatarId: bot.avatarId,
        isBot: true,
        score: 0,
        currentStreak: 0,
        bestStreak: 0,
      };
    }
  });

  const edges: Record<string, DotsColor | null> = {};
  for (const id of getAllEdgeIds(config.gridSize)) {
    edges[id] = null;
  }

  const boxes: Record<string, DotsColor | null> = {};
  for (let r = 0; r < config.gridSize; r += 1) {
    for (let c = 0; c < config.gridSize; c += 1) {
      boxes[boxId(r, c)] = null;
    }
  }

  const firstPlayer = players[turnOrder[0]]!;

  return {
    matchId: `dots-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    config,
    turnOrder,
    currentTurnIndex: 0,
    players,
    edges,
    boxes,
    lastEdgeId: null,
    lastClaimedBoxIds: [],
    claimedBoxCount: 0,
    totalBoxes: config.gridSize * config.gridSize,
    phase: 'playing',
    result: null,
    turnNumber: 1,
    lastMessage: `${firstPlayer.name} goes first — tap any dashed edge!`,
  };
}

export function computeDotsResult(
  turnOrder: DotsColor[],
  players: Record<DotsColor, DotsPlayer | null>
): DotsMatchResult {
  const rankings = [...turnOrder].sort((a, b) => {
    const pa = players[a]!;
    const pb = players[b]!;
    if (pb.score !== pa.score) return pb.score - pa.score;
    return pb.bestStreak - pa.bestStreak;
  });

  const topScore = players[rankings[0]]!.score;
  const tiedColors = rankings.filter((c) => players[c]!.score === topScore);
  const isDraw = tiedColors.length > 1;

  return {
    isDraw,
    winnerColor: isDraw ? null : rankings[0],
    tiedColors: isDraw ? tiedColors : [],
    rankings,
  };
}

export function applyDotsEdgeMove(state: DotsMatchState, targetEdgeId: string): DotsMoveOutcome {
  if (state.phase !== 'playing' || state.edges[targetEdgeId] !== null) {
    return {
      state,
      capturedBoxIds: [],
      grantedBonusTurn: false,
      finished: state.phase === 'finished',
    };
  }

  const activeColor = getCurrentDotsColor(state);
  const activePlayer = state.players[activeColor]!;
  const nextEdges: Record<string, DotsColor | null> = {
    ...state.edges,
    [targetEdgeId]: activeColor,
  };

  const nextBoxes: Record<string, DotsColor | null> = { ...state.boxes };
  const capturedBoxIds: string[] = [];

  for (const { row, col } of getAdjacentBoxesForEdge(targetEdgeId, state.config.gridSize)) {
    const bId = boxId(row, col);
    if (nextBoxes[bId] === null && countClaimedBoxSides(nextEdges, row, col) === 4) {
      nextBoxes[bId] = activeColor;
      capturedBoxIds.push(bId);
    }
  }

  const capturedCount = capturedBoxIds.length;
  const nextClaimedBoxCount = state.claimedBoxCount + capturedCount;
  const finished = nextClaimedBoxCount >= state.totalBoxes;
  const grantedBonusTurn = capturedCount > 0 && !finished;

  const nextStreak = capturedCount > 0 ? activePlayer.currentStreak + capturedCount : 0;
  const nextPlayers: Record<DotsColor, DotsPlayer | null> = {
    ...state.players,
    [activeColor]: {
      ...activePlayer,
      score: activePlayer.score + capturedCount,
      currentStreak: nextStreak,
      bestStreak: Math.max(activePlayer.bestStreak, nextStreak),
    },
  };

  const nextTurnIndex = finished
    ? state.currentTurnIndex
    : grantedBonusTurn
      ? state.currentTurnIndex
      : (state.currentTurnIndex + 1) % state.turnOrder.length;

  const result = finished ? computeDotsResult(state.turnOrder, nextPlayers) : null;

  let lastMessage: string;
  if (finished && result) {
    lastMessage = result.isDraw
      ? `Match ended in a ${result.tiedColors.length}-way draw!`
      : `${nextPlayers[result.winnerColor!]!.name} wins with ${nextPlayers[result.winnerColor!]!.score} boxes!`;
  } else if (capturedCount === 2) {
    lastMessage = `${activePlayer.name} scored a DOUBLE box! Bonus turn!`;
  } else if (capturedCount === 1) {
    lastMessage = `${activePlayer.name} claimed a box! Bonus turn!`;
  } else {
    const nextPlayer = nextPlayers[state.turnOrder[nextTurnIndex]]!;
    lastMessage = `${nextPlayer.name}'s turn — draw an edge.`;
  }

  const nextState: DotsMatchState = {
    ...state,
    players: nextPlayers,
    edges: nextEdges,
    boxes: nextBoxes,
    lastEdgeId: targetEdgeId,
    lastClaimedBoxIds: capturedBoxIds,
    claimedBoxCount: nextClaimedBoxCount,
    currentTurnIndex: nextTurnIndex,
    phase: finished ? 'finished' : 'playing',
    result,
    turnNumber: state.turnNumber + 1,
    lastMessage,
  };

  return {
    state: nextState,
    capturedBoxIds,
    grantedBonusTurn,
    finished,
  };
}
