import { useMemo } from 'react';
import { LADDERS, SNAKES, tileToGridCoord } from './engine';
import { SNAKES_COLOR_HEX, type SnakesColor, type SnakesJump, type SnakesPlayer } from './types';

const BOARD_VIEWBOX = 1000;
const BOARD_PAD = 16;
const CELL = (BOARD_VIEWBOX - BOARD_PAD * 2) / 10;

interface Point {
  x: number;
  y: number;
}

export function getTileCenter(tile: number): Point {
  if (tile <= 0) {
    // Stage off-board pawns neatly in the lower portion of Tile 1
    const { row, col } = tileToGridCoord(1);
    return {
      x: BOARD_PAD + col * CELL + CELL * 0.5,
      y: BOARD_PAD + row * CELL + CELL * 0.62,
    };
  }
  const { row, col } = tileToGridCoord(tile);
  return {
    x: BOARD_PAD + col * CELL + CELL * 0.5,
    y: BOARD_PAD + row * CELL + CELL * 0.5,
  };
}

const SNAKE_PALETTES: ReadonlyArray<{ body: string; stripe: string; belly: string }> = [
  { body: '#10B981', stripe: '#047857', belly: '#A7F3D0' },
  { body: '#F43F5E', stripe: '#BE123C', belly: '#FECDD3' },
  { body: '#8B5CF6', stripe: '#5B21B6', belly: '#DDD6FE' },
  { body: '#06B6D4', stripe: '#0E7490', belly: '#A5F3FC' },
  { body: '#FB7185', stripe: '#9F1239', belly: '#FFE4E6' },
  { body: '#84CC16', stripe: '#4D7C0F', belly: '#ECFCCB' },
  { body: '#EC4899', stripe: '#9D174D', belly: '#FBCFE8' },
  { body: '#14B8A6', stripe: '#115E59', belly: '#99F6E4' },
];

interface SnakeGeometry {
  jump: SnakesJump;
  pathD: string;
  head: Point;
  headAngleDeg: number;
  palette: { body: string; stripe: string; belly: string };
}

/**
 * Generates a smooth multi-wave sinusoidal path from snake head (from) to tail (to).
 * Exported so gameplay can glide a pawn along the exact same curve.
 */
export function buildSnakeWavePoints(fromTile: number, toTile: number, samples = 24): Point[] {
  const start = getTileCenter(fromTile);
  const end = getTileCenter(toTile);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  // Choose wave count & amplitude proportional to distance for balanced S-curves
  const waves = dist > 420 ? 3 : dist > 220 ? 2 : 1.5;
  const amp = Math.min(34, Math.max(16, dist * 0.085));
  const dirSign = (fromTile % 2 === 0 ? 1 : -1);

  const pts: Point[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const envelope = Math.sin(Math.PI * t);
    const offset = Math.sin(t * Math.PI * 2 * waves) * amp * envelope * dirSign;
    pts.push({
      x: start.x + dx * t + nx * offset,
      y: start.y + dy * t + ny * offset,
    });
  }
  return pts;
}

function pointsToSmoothPath(pts: Point[]): string {
  if (pts.length < 2) return '';
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}, ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

function buildLadderGeometry(jump: SnakesJump) {
  const start = getTileCenter(jump.from);
  const end = getTileCenter(jump.to);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = (-dy / dist) * 12;
  const ny = (dx / dist) * 12;

  const rail1 = { x1: start.x + nx, y1: start.y + ny, x2: end.x + nx, y2: end.y + ny };
  const rail2 = { x1: start.x - nx, y1: start.y - ny, x2: end.x - nx, y2: end.y - ny };

  const rungCount = Math.max(3, Math.round(dist / 36));
  const rungs: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  for (let i = 1; i < rungCount; i += 1) {
    const t = i / rungCount;
    const cx = start.x + dx * t;
    const cy = start.y + dy * t;
    rungs.push({
      x1: cx + nx,
      y1: cy + ny,
      x2: cx - nx,
      y2: cy - ny,
    });
  }

  return { jump, rail1, rail2, rungs };
}

/** Deterministic corner offsets so 2–4 pawns on the same tile never overlap. */
const MULTI_PAWN_OFFSETS: Record<number, ReadonlyArray<Point>> = {
  1: [{ x: 0, y: 0 }],
  2: [
    { x: -18, y: 8 },
    { x: 18, y: -8 },
  ],
  3: [
    { x: 0, y: -18 },
    { x: -20, y: 15 },
    { x: 20, y: 15 },
  ],
  4: [
    { x: -19, y: -16 },
    { x: 19, y: -16 },
    { x: -19, y: 18 },
    { x: 19, y: 18 },
  ],
};

export interface SnakesBoardProps {
  turnOrder: SnakesColor[];
  players: Record<SnakesColor, SnakesPlayer | null>;
  activeColor: SnakesColor;
  /** Temporary animated tile override for the moving pawn during hops. */
  animatedTileByColor: Partial<Record<SnakesColor, number>>;
  /** Temporary exact SVG coordinate override while gliding along a ladder or snake. */
  glidingCoordByColor: Partial<Record<SnakesColor, Point>>;
  hoppingColor: SnakesColor | null;
  hopTick: number;
  highlightJump: SnakesJump | null;
  boardSizePx: number;
}

export function SnakesBoard({
  turnOrder,
  players,
  activeColor,
  animatedTileByColor,
  glidingCoordByColor,
  hoppingColor,
  hopTick,
  highlightJump,
  boardSizePx,
}: SnakesBoardProps) {
  const tiles = useMemo(() => {
    const list: Array<{ tile: number; row: number; col: number }> = [];
    for (let t = 1; t <= 100; t += 1) {
      const { row, col } = tileToGridCoord(t);
      list.push({ tile: t, row, col });
    }
    return list;
  }, []);

  const ladderGeoms = useMemo(() => LADDERS.map(buildLadderGeometry), []);

  const snakeGeoms = useMemo<SnakeGeometry[]>(() => {
    return SNAKES.map((jump, idx) => {
      const pts = buildSnakeWavePoints(jump.from, jump.to, 20);
      const head = pts[0];
      const neck = pts[1] ?? pts[0];
      // Face head slightly opposite neck direction
      const headAngleDeg = (Math.atan2(head.y - neck.y, head.x - neck.x) * 180) / Math.PI;
      return {
        jump,
        pathD: pointsToSmoothPath(pts),
        head,
        headAngleDeg,
        palette: SNAKE_PALETTES[idx % SNAKE_PALETTES.length],
      };
    });
  }, []);

  // Group non-gliding pawns by displayed tile so shared squares apply clean corner offsets
  const displayedTileByColor: Partial<Record<SnakesColor, number>> = {};
  const occupantsByTile: Record<number, SnakesColor[]> = {};
  for (const color of turnOrder) {
    const player = players[color];
    if (!player) continue;
    const tile = animatedTileByColor[color] ?? player.tile;
    displayedTileByColor[color] = tile;
    if (!glidingCoordByColor[color]) {
      const groupKey = tile <= 0 ? 0 : tile;
      if (!occupantsByTile[groupKey]) occupantsByTile[groupKey] = [];
      occupantsByTile[groupKey].push(color);
    }
  }

  return (
    <div
      style={{ width: boardSizePx, height: boardSizePx }}
      className="relative shrink-0 rounded-2xl border-2 border-slate-700/90 bg-[#0D1527] shadow-2xl overflow-hidden"
    >
      <svg
        viewBox={`0 0 ${BOARD_VIEWBOX} ${BOARD_VIEWBOX}`}
        className="h-full w-full block select-none"
        role="img"
        aria-label="Snakes and Ladders 10 by 10 board"
      >
        <defs>
          <linearGradient id="snakesBoardFrame" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#09101F" />
          </linearGradient>
          <linearGradient id="tileWinGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#B45309" stopOpacity="0.28" />
          </linearGradient>
          <linearGradient id="tileStartEmerald" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#047857" stopOpacity="0.24" />
          </linearGradient>
          <filter id="pieceShadow" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#020617" floodOpacity="0.7" />
          </filter>
        </defs>

        {/* Outer board backdrop */}
        <rect x="0" y="0" width={BOARD_VIEWBOX} height={BOARD_VIEWBOX} fill="url(#snakesBoardFrame)" />

        {/* 10x10 Zigzag Grid */}
        <g>
          {tiles.map(({ tile, row, col }) => {
            const x = BOARD_PAD + col * CELL;
            const y = BOARD_PAD + row * CELL;
            const isStart = tile === 1;
            const isWin = tile === 100;
            const isEven = (row + col) % 2 === 0;
            const rowFromBottom = 9 - row;
            const isLadderStart = LADDERS.some((l) => l.from === tile);
            const isSnakeHead = SNAKES.some((s) => s.from === tile);

            let fill = isEven ? '#142038' : '#1A2946';
            if (isStart) fill = 'url(#tileStartEmerald)';
            if (isWin) fill = 'url(#tileWinGold)';

            return (
              <g key={tile}>
                <rect
                  x={x + 1.5}
                  y={y + 1.5}
                  width={CELL - 3}
                  height={CELL - 3}
                  rx="8"
                  fill={fill}
                  stroke={
                    isWin
                      ? '#FBBF24'
                      : isStart
                        ? '#34D399'
                        : isLadderStart
                          ? 'rgba(245, 158, 11, 0.35)'
                          : isSnakeHead
                            ? 'rgba(244, 63, 94, 0.32)'
                            : '#233454'
                  }
                  strokeWidth={isWin || isStart ? 2.5 : 1.2}
                />

                {/* Tile number */}
                <text
                  x={x + 10}
                  y={y + 23}
                  fill={isWin ? '#FEF08A' : isStart ? '#A7F3D0' : '#94A3B8'}
                  fontSize={isWin || isStart ? 18 : 16}
                  fontWeight={isWin || isStart ? 800 : 700}
                  fontFamily="JetBrains Mono, ui-monospace, monospace"
                >
                  {tile}
                </text>

                {/* Distinct Start & Win markers */}
                {isStart && (
                  <text
                    x={x + CELL - 10}
                    y={y + 22}
                    textAnchor="end"
                    fill="#34D399"
                    fontSize="12"
                    fontWeight="800"
                    letterSpacing="0.06em"
                  >
                    START
                  </text>
                )}
                {isWin && (
                  <g transform={`translate(${x + CELL * 0.52}, ${y + CELL * 0.58})`}>
                    <path
                      d="M -20 12 L -16 -10 L -6 1 L 0 -14 L 6 1 L 16 -10 L 20 12 Z"
                      fill="#FBBF24"
                      stroke="#FEF08A"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <text
                      x="0"
                      y="27"
                      textAnchor="middle"
                      fill="#FEF08A"
                      fontSize="11"
                      fontWeight="900"
                      letterSpacing="0.1em"
                    >
                      WIN
                    </text>
                  </g>
                )}

                {/* Subtle zigzag row direction cue at the start of each row */}
                {!isStart && !isWin && tile % 10 === 1 && (
                  <text
                    x={x + CELL - 10}
                    y={y + CELL - 10}
                    textAnchor="end"
                    fill="#475569"
                    fontSize="14"
                    fontWeight="700"
                  >
                    {rowFromBottom % 2 === 0 ? '→' : '←'}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {/* 8 Amber Wooden Ladders */}
        <g>
          {ladderGeoms.map(({ jump, rail1, rail2, rungs }) => {
            const isHighlighted =
              highlightJump?.kind === 'ladder' && highlightJump.from === jump.from;
            return (
              <g
                key={`ladder-${jump.from}`}
                opacity={isHighlighted ? 1 : 0.92}
                filter="url(#pieceShadow)"
              >
                {/* Rungs */}
                {rungs.map((r, i) => (
                  <g key={i}>
                    <line
                      x1={r.x1}
                      y1={r.y1}
                      x2={r.x2}
                      y2={r.y2}
                      stroke="#78350F"
                      strokeWidth="7.5"
                      strokeLinecap="round"
                    />
                    <line
                      x1={r.x1}
                      y1={r.y1}
                      x2={r.x2}
                      y2={r.y2}
                      stroke={isHighlighted ? '#FDE68A' : '#FBBF24'}
                      strokeWidth="4.2"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
                {/* Side rails */}
                {[rail1, rail2].map((rail, i) => (
                  <g key={i}>
                    <line
                      x1={rail.x1}
                      y1={rail.y1}
                      x2={rail.x2}
                      y2={rail.y2}
                      stroke="#78350F"
                      strokeWidth="9.5"
                      strokeLinecap="round"
                    />
                    <line
                      x1={rail.x1}
                      y1={rail.y1}
                      x2={rail.x2}
                      y2={rail.y2}
                      stroke={isHighlighted ? '#FEF08A' : '#F59E0B'}
                      strokeWidth="5.2"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
              </g>
            );
          })}
        </g>

        {/* 8 Wavy Curved Snakes with Eyes */}
        <g>
          {snakeGeoms.map(({ jump, pathD, head, headAngleDeg, palette }) => {
            const isHighlighted =
              highlightJump?.kind === 'snake' && highlightJump.from === jump.from;
            return (
              <g
                key={`snake-${jump.from}`}
                opacity={isHighlighted ? 1 : 0.94}
                filter="url(#pieceShadow)"
              >
                {/* Dark outline */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="#090D18"
                  strokeWidth={isHighlighted ? 19 : 16.5}
                  strokeLinecap="round"
                />
                {/* Main snake body */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={palette.body}
                  strokeWidth={isHighlighted ? 13 : 11}
                  strokeLinecap="round"
                />
                {/* Striped scales */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={palette.stripe}
                  strokeWidth="7"
                  strokeDasharray="6 14"
                  strokeLinecap="round"
                />
                {/* Subtle belly sheen */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={palette.belly}
                  strokeOpacity="0.45"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />

                {/* Snake Head with Eyes & Forked Tongue */}
                <g transform={`translate(${head.x}, ${head.y}) rotate(${headAngleDeg})`}>
                  {/* Forked tongue */}
                  <path
                    d="M 11 0 L 19 0 M 19 0 L 23 -3.5 M 19 0 L 23 3.5"
                    fill="none"
                    stroke="#FB7185"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  {/* Head oval */}
                  <ellipse
                    cx="1"
                    cy="0"
                    rx="12.5"
                    ry="9.5"
                    fill={palette.body}
                    stroke="#090D18"
                    strokeWidth="2.4"
                  />
                  {/* Two bright eyes + pupils */}
                  <circle cx="4.5" cy="-4.2" r="3.4" fill="#FFFFFF" />
                  <circle cx="4.5" cy="4.2" r="3.4" fill="#FFFFFF" />
                  <circle cx="5.7" cy="-4.2" r="1.65" fill="#0F172A" />
                  <circle cx="5.7" cy="4.2" r="1.65" fill="#0F172A" />
                </g>
              </g>
            );
          })}
        </g>

        {/* Player Pawns with Corner Offsets */}
        <g>
          {turnOrder.map((color) => {
            const player = players[color];
            if (!player) return null;

            const glidingCoord = glidingCoordByColor[color];
            const tile = displayedTileByColor[color] ?? player.tile;
            const base = glidingCoord ?? getTileCenter(tile);

            let offset: Point = { x: 0, y: 0 };
            if (!glidingCoord) {
              const groupKey = tile <= 0 ? 0 : tile;
              const group = occupantsByTile[groupKey] ?? [color];
              const idxInGroup = group.indexOf(color);
              const table = MULTI_PAWN_OFFSETS[Math.min(4, group.length)] ?? MULTI_PAWN_OFFSETS[1];
              offset = table[idxInGroup] ?? { x: 0, y: 0 };
            }

            const cx = base.x + offset.x;
            const cy = base.y + offset.y;
            const palette = SNAKES_COLOR_HEX[color];
            const isActive = color === activeColor;
            const isHopping = color === hoppingColor;
            const scale = !glidingCoord && (occupantsByTile[tile <= 0 ? 0 : tile]?.length ?? 1) > 1 ? 0.86 : 1;

            return (
              <g
                key={color}
                style={{
                  transform: `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`,
                  transition: glidingCoord
                    ? 'transform 45ms linear'
                    : 'transform 145ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <g
                  key={isHopping ? `hop-${hopTick}` : 'idle'}
                  className={isHopping ? 'animate-token-hop' : undefined}
                >
                  <g transform={`scale(${scale})`} filter="url(#pieceShadow)">
                    {isActive && (
                      <circle
                        cx="0"
                        cy="0"
                        r="24"
                        fill="none"
                        stroke={palette.light}
                        strokeWidth="3.5"
                        opacity="0.9"
                        className="animate-token-ring"
                      />
                    )}
                    {/* Pawn body */}
                    <circle
                      cx="0"
                      cy="0"
                      r="18"
                      fill={palette.fill}
                      stroke="#FFFFFF"
                      strokeWidth="3.4"
                    />
                    <circle
                      cx="0"
                      cy="0"
                      r="12"
                      fill="none"
                      stroke={palette.stroke}
                      strokeWidth="2"
                      opacity="0.55"
                    />
                    {/* Gloss highlight */}
                    <circle cx="-5" cy="-6" r="4.5" fill="#FFFFFF" opacity="0.45" />
                    {/* Initial letter */}
                    <text
                      x="0"
                      y="5.5"
                      textAnchor="middle"
                      fill={color === 'yellow' ? '#0F172A' : '#FFFFFF'}
                      fontSize="14"
                      fontWeight="900"
                    >
                      {(player.name[0] ?? color[0]).toUpperCase()}
                    </text>
                  </g>
                </g>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
