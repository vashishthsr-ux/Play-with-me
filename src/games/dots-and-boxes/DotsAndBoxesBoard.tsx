import { useState } from 'react';
import { boxId, edgeId } from './engine';
import { DOTS_COLOR_HEX, type DotsColor, type DotsPlayer, type GridSize } from './types';

export interface DotsAndBoxesBoardProps {
  gridSize: GridSize;
  edges: Record<string, DotsColor | null>;
  boxes: Record<string, DotsColor | null>;
  players: Record<DotsColor, DotsPlayer | null>;
  activeColor: DotsColor;
  lastEdgeId: string | null;
  lastClaimedBoxIds: string[];
  interactive: boolean;
  boardSizePx: number;
  onSelectEdge: (edgeKey: string) => void;
}

const VIEWBOX = 600;
const PAD = 48;

export function DotsAndBoxesBoard({
  gridSize,
  edges,
  boxes,
  players,
  activeColor,
  lastEdgeId,
  lastClaimedBoxIds,
  interactive,
  boardSizePx,
  onSelectEdge,
}: DotsAndBoxesBoardProps) {
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);

  const cell = (VIEWBOX - PAD * 2) / gridSize;
  const dotRadius = gridSize === 3 ? 11.5 : gridSize === 4 ? 10 : 8.5;
  const edgeStroke = gridSize === 3 ? 12 : gridSize === 4 ? 10.5 : 9;
  const hitboxStroke = Math.max(36, Math.round(cell * 0.34));
  const initialsFontSize = gridSize === 3 ? 44 : gridSize === 4 ? 34 : 26;

  const activeHex = DOTS_COLOR_HEX[activeColor];
  const lastClaimedSet = new Set(lastClaimedBoxIds);

  const horizontalEdges: Array<{ id: string; x1: number; y1: number; x2: number; y2: number }> = [];
  for (let r = 0; r <= gridSize; r += 1) {
    for (let c = 0; c < gridSize; c += 1) {
      horizontalEdges.push({
        id: edgeId('h', r, c),
        x1: PAD + c * cell,
        y1: PAD + r * cell,
        x2: PAD + (c + 1) * cell,
        y2: PAD + r * cell,
      });
    }
  }

  const verticalEdges: Array<{ id: string; x1: number; y1: number; x2: number; y2: number }> = [];
  for (let r = 0; r < gridSize; r += 1) {
    for (let c = 0; c <= gridSize; c += 1) {
      verticalEdges.push({
        id: edgeId('v', r, c),
        x1: PAD + c * cell,
        y1: PAD + r * cell,
        x2: PAD + c * cell,
        y2: PAD + (r + 1) * cell,
      });
    }
  }

  const allEdgeSegments = [...horizontalEdges, ...verticalEdges];

  return (
    <div
      style={{ width: boardSizePx, height: boardSizePx }}
      className="relative shrink-0 rounded-3xl border-2 border-slate-700/90 bg-gradient-to-br from-[#142038] via-[#101A2F] to-[#0B1325] shadow-2xl overflow-hidden touch-manipulation select-none"
    >
      <svg
        viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
        className="h-full w-full block touch-manipulation select-none"
        role="img"
        aria-label={`Dots and Boxes ${gridSize} by ${gridSize} grid`}
      >
        <defs>
          <filter
            id="lastEdgeWhiteGlow"
            filterUnits="userSpaceOnUse"
            x="0"
            y="0"
            width={VIEWBOX}
            height={VIEWBOX}
          >
            <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#FFFFFF" floodOpacity="0.95" />
          </filter>
          <filter
            id="dotGlow"
            filterUnits="userSpaceOnUse"
            x="0"
            y="0"
            width={VIEWBOX}
            height={VIEWBOX}
          >
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#020617" floodOpacity="0.7" />
          </filter>
        </defs>

        {/* 1. Box Fills & Player Initials */}
        <g>
          {Array.from({ length: gridSize }).map((_, r) =>
            Array.from({ length: gridSize }).map((__, c) => {
              const id = boxId(r, c);
              const ownerColor = boxes[id];
              const x = PAD + c * cell;
              const y = PAD + r * cell;
              const inset = Math.max(8, Math.round(cell * 0.08));

              if (!ownerColor) {
                return (
                  <rect
                    key={id}
                    x={x + inset}
                    y={y + inset}
                    width={cell - inset * 2}
                    height={cell - inset * 2}
                    rx="12"
                    fill="#0C1426"
                    fillOpacity="0.45"
                  />
                );
              }

              const owner = players[ownerColor];
              const hex = DOTS_COLOR_HEX[ownerColor];
              const isJustClaimed = lastClaimedSet.has(id);

              return (
                <g key={id}>
                  <rect
                    x={x + inset}
                    y={y + inset}
                    width={cell - inset * 2}
                    height={cell - inset * 2}
                    rx="12"
                    fill={hex.fill}
                    fillOpacity={isJustClaimed ? 0.42 : 0.28}
                    stroke={isJustClaimed ? '#FFFFFF' : hex.stroke}
                    strokeOpacity={isJustClaimed ? 0.85 : 0.5}
                    strokeWidth={isJustClaimed ? 3 : 2}
                  />
                  <text
                    x={x + cell / 2}
                    y={y + cell / 2 + initialsFontSize * 0.36}
                    textAnchor="middle"
                    fill={hex.text}
                    fontSize={initialsFontSize}
                    fontWeight="900"
                    letterSpacing="0.03em"
                    className="pointer-events-none"
                  >
                    {owner?.initials ?? ownerColor[0].toUpperCase()}
                  </text>
                </g>
              );
            })
          )}
        </g>

        {/* 2. Unclaimed Dashed Guides + Claimed Edges */}
        <g>
          {allEdgeSegments.map(({ id, x1, y1, x2, y2 }) => {
            const ownerColor = edges[id];
            const isLast = id === lastEdgeId;
            const isHovered = interactive && !ownerColor && hoveredEdgeId === id;

            if (!ownerColor) {
              return (
                <g key={id}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isHovered ? activeHex.stroke : '#334155'}
                    strokeWidth={isHovered ? edgeStroke * 0.78 : 3.5}
                    strokeDasharray={isHovered ? undefined : '7 8'}
                    strokeOpacity={isHovered ? 0.75 : 0.85}
                    strokeLinecap="round"
                    className="pointer-events-none transition-all duration-100"
                  />
                  {/* Oversized transparent touch hitbox for reliable mobile taps */}
                  <rect
                    x={
                      y1 === y2
                        ? x1 + dotRadius
                        : x1 - hitboxStroke / 2
                    }
                    y={
                      y1 === y2
                        ? y1 - hitboxStroke / 2
                        : y1 + dotRadius
                    }
                    width={
                      y1 === y2
                        ? Math.max(12, x2 - x1 - dotRadius * 2)
                        : hitboxStroke
                    }
                    height={
                      y1 === y2
                        ? hitboxStroke
                        : Math.max(12, y2 - y1 - dotRadius * 2)
                    }
                    rx="12"
                    fill="rgba(255,255,255,0.001)"
                    pointerEvents={interactive ? 'all' : 'none'}
                    className={interactive ? 'cursor-pointer touch-manipulation' : undefined}
                    data-edge-id={id}
                    role={interactive ? 'button' : undefined}
                    aria-label={interactive ? `Draw edge ${id}` : undefined}
                    onMouseEnter={() => {
                      if (interactive) setHoveredEdgeId(id);
                    }}
                    onMouseLeave={() => {
                      if (hoveredEdgeId === id) setHoveredEdgeId(null);
                    }}
                    onClick={() => {
                      if (!interactive) return;
                      setHoveredEdgeId(null);
                      onSelectEdge(id);
                    }}
                  />
                </g>
              );
            }

            const hex = DOTS_COLOR_HEX[ownerColor];
            return (
              <g key={id} filter={isLast ? 'url(#lastEdgeWhiteGlow)' : undefined}>
                {isLast && (
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#FFFFFF"
                    strokeWidth={edgeStroke + 5}
                    strokeOpacity="0.92"
                    strokeLinecap="round"
                  />
                )}
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={hex.stroke}
                  strokeWidth={edgeStroke}
                  strokeLinecap="round"
                />
              </g>
            );
          })}
        </g>

        {/* 3. Crisp Grid Dots on Top */}
        <g filter="url(#dotGlow)" className="pointer-events-none">
          {Array.from({ length: gridSize + 1 }).map((_, r) =>
            Array.from({ length: gridSize + 1 }).map((__, c) => (
              <g key={`dot-${r}-${c}`}>
                <circle
                  cx={PAD + c * cell}
                  cy={PAD + r * cell}
                  r={dotRadius}
                  fill="#F8FAFC"
                  stroke="#0F172A"
                  strokeWidth="2.5"
                />
                <circle
                  cx={PAD + c * cell - dotRadius * 0.28}
                  cy={PAD + r * cell - dotRadius * 0.28}
                  r={dotRadius * 0.26}
                  fill="#FFFFFF"
                />
              </g>
            ))
          )}
        </g>
      </svg>
    </div>
  );
}
