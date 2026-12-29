import { useEffect, useMemo, useRef } from 'react';
import {
  getTokenAnchorCoord,
  HOME_COLUMN_COORDS,
  OUTER_TRACK_COORDS,
  SAFE_STAR_INDICES,
  SAFE_START_INDICES,
  YARD_SLOT_ANCHORS,
} from './engine';
import type { BoardCoord, MoveOption, PlayerColor, TokenState } from './types';

const PALETTE: Record<
  PlayerColor,
  {
    main: string;
    dark: string;
    light: string;
    soft: string;
    tokenGrad: string;
    ring: string;
    textOnMain: string;
  }
> = {
  red: {
    main: '#EF4444',
    dark: '#B91C1C',
    light: '#FCA5A5',
    soft: '#FEE2E2',
    tokenGrad: 'radial-gradient(circle at 32% 28%, #FCA5A5 0%, #EF4444 48%, #991B1B 100%)',
    ring: '#FCA5A5',
    textOnMain: '#FFFFFF',
  },
  green: {
    main: '#22C55E',
    dark: '#15803D',
    light: '#86EFAC',
    soft: '#DCFCE7',
    tokenGrad: 'radial-gradient(circle at 32% 28%, #86EFAC 0%, #22C55E 48%, #166534 100%)',
    ring: '#86EFAC',
    textOnMain: '#FFFFFF',
  },
  yellow: {
    main: '#FACC15',
    dark: '#A16207',
    light: '#FEF08A',
    soft: '#FEF9C3',
    tokenGrad: 'radial-gradient(circle at 32% 28%, #FEF08A 0%, #FACC15 48%, #CA8A04 100%)',
    ring: '#FEF08A',
    textOnMain: '#0F172A',
  },
  blue: {
    main: '#3B82F6',
    dark: '#1D4ED8',
    light: '#93C5FD',
    soft: '#DBEAFE',
    tokenGrad: 'radial-gradient(circle at 32% 28%, #93C5FD 0%, #3B82F6 48%, #1E40AF 100%)',
    ring: '#93C5FD',
    textOnMain: '#FFFFFF',
  },
};

function starPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(' ');
}

/** Offsets (in fraction of 1 cell) when multiple tokens share the same square */
function getStackOffset(index: number, total: number): { dx: number; dy: number; scale: number } {
  if (total <= 1) return { dx: 0, dy: 0, scale: 1 };
  if (total === 2) {
    const offsets = [
      { dx: -0.2, dy: -0.1 },
      { dx: 0.2, dy: 0.1 },
    ];
    return { ...offsets[index], scale: 0.78 };
  }
  if (total === 3) {
    const offsets = [
      { dx: 0, dy: -0.21 },
      { dx: -0.22, dy: 0.17 },
      { dx: 0.22, dy: 0.17 },
    ];
    return { ...offsets[index], scale: 0.7 };
  }
  if (total === 4) {
    const offsets = [
      { dx: -0.21, dy: -0.21 },
      { dx: 0.21, dy: -0.21 },
      { dx: -0.21, dy: 0.21 },
      { dx: 0.21, dy: 0.21 },
    ];
    return { ...offsets[index], scale: 0.65 };
  }
  // 5+ tokens on a busy safe square: circular ring layout
  const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
  return {
    dx: Math.cos(angle) * 0.26,
    dy: Math.sin(angle) * 0.26,
    scale: 0.56,
  };
}

export interface CaptureBurst {
  id: number;
  row: number;
  col: number;
  color: PlayerColor;
}

export function LudoBoard({
  tokens,
  activeColor,
  validMoves,
  interactive,
  animatedProgressByTokenId,
  animatedAnchorByTokenId,
  hoppingTokenId,
  yardExitingTokenId,
  hopRevision,
  captureReturningTokenIds,
  captureBurst,
  boardSizePx,
  onSelectToken,
}: {
  tokens: readonly TokenState[];
  activeColor: PlayerColor;
  validMoves: readonly MoveOption[];
  interactive: boolean;
  animatedProgressByTokenId: Record<string, number>;
  animatedAnchorByTokenId: Record<string, BoardCoord>;
  hoppingTokenId: string | null;
  yardExitingTokenId: string | null;
  hopRevision: number;
  captureReturningTokenIds: string[];
  captureBurst: CaptureBurst | null;
  boardSizePx: number;
  onSelectToken: (tokenId: string) => void;
}) {
  const tokenBodyRefs = useRef<Record<string, HTMLSpanElement | null>>({});

  useEffect(() => {
    if (!hoppingTokenId || hopRevision === 0) return;
    const body = tokenBodyRefs.current[hoppingTokenId];
    if (!body) return;
    const hopHeight = yardExitingTokenId === hoppingTokenId ? 26 : 7;
    const animation = body.animate(
      [
        { transform: 'translate3d(0, 0, 0) scale(1)' },
        { transform: `translate3d(0, -${hopHeight}px, 0) scale(1.16)`, offset: 0.42 },
        { transform: 'translate3d(0, 0, 0) scale(1)' },
      ],
      { duration: 150, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    return () => animation.cancel();
  }, [hoppingTokenId, hopRevision, yardExitingTokenId]);

  const validTokenIds = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const m of validMoves) {
      map[m.tokenId] = true;
    }
    return map;
  }, [validMoves]);

  // Compute rendered positions and group tokens sharing the exact same tile
  const positionedTokens = useMemo(() => {
    const resolved = tokens.map((token) => {
      const progress =
        animatedProgressByTokenId[token.id] !== undefined
          ? animatedProgressByTokenId[token.id]
          : token.progress;
      const anchor =
        animatedAnchorByTokenId[token.id] ??
        getTokenAnchorCoord(token.color, token.slotIndex, progress);
      // All pieces sharing a destination use a common group key; distinct Yard slots have distinct anchors.
      const groupKey = `${anchor.row.toFixed(2)}-${anchor.col.toFixed(2)}`;
      return { token, progress, anchor, groupKey };
    });

    const groups: Record<string, typeof resolved> = {};
    for (const item of resolved) {
      if (!groups[item.groupKey]) groups[item.groupKey] = [];
      groups[item.groupKey].push(item);
    }

    return resolved.map((item) => {
      const group = groups[item.groupKey];
      // Put active player's movable tokens last in DOM order so they are easiest to tap
      const sortedGroup = [...group].sort((a, b) => {
        const aMovable = validTokenIds[a.token.id] ? 1 : 0;
        const bMovable = validTokenIds[b.token.id] ? 1 : 0;
        if (aMovable !== bMovable) return aMovable - bMovable;
        return a.token.id.localeCompare(b.token.id);
      });
      const idx = sortedGroup.findIndex((g) => g.token.id === item.token.id);
      const { dx, dy, scale } = getStackOffset(idx, sortedGroup.length);
      return {
        ...item,
        dx,
        dy,
        scale,
        isMovable: Boolean(validTokenIds[item.token.id]) && interactive,
        isHopping: hoppingTokenId === item.token.id,
        isCaptureReturning: captureReturningTokenIds.includes(item.token.id),
      };
    });
  }, [
    tokens,
    animatedProgressByTokenId,
    animatedAnchorByTokenId,
    validTokenIds,
    interactive,
    hoppingTokenId,
    captureReturningTokenIds,
  ]);

  const startColorByIndex: Record<number, PlayerColor> = {
    0: 'red',
    13: 'green',
    26: 'yellow',
    39: 'blue',
  };

  const arrowRotationByColor: Record<PlayerColor, number> = {
    red: 0,
    green: 90,
    yellow: 180,
    blue: 270,
  };

  const cellSizePx = Math.max(1, (boardSizePx - 4) / 15);

  return (
    <div
      style={{ width: boardSizePx, height: boardSizePx }}
      className="relative shrink-0 rounded-2xl border-2 border-slate-700/90 bg-[#0F172A] shadow-2xl shadow-black/60 overflow-hidden select-none"
    >
      {/* Crisp 15x15 SVG Ludo Board */}
      <svg
        viewBox="0 0 1500 1500"
        className="block h-full w-full"
        role="img"
        aria-label="Standard 15 by 15 Ludo board"
      >
        <defs>
          <filter id="yardGlow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="0" stdDeviation="12" floodColor="#FFFFFF" floodOpacity="0.35" />
          </filter>
        </defs>

        {/* Base neutral board canvas */}
        <rect x="0" y="0" width="1500" height="1500" fill="#F8FAFC" />

        {/* 52 Outer Track Squares */}
        {OUTER_TRACK_COORDS.map((cell, idx) => {
          const x = cell.col * 100;
          const y = cell.row * 100;
          const startColor = startColorByIndex[idx];
          const isStar = SAFE_STAR_INDICES.includes(idx);
          const isStart = SAFE_START_INDICES.includes(idx);

          const fill = startColor
            ? PALETTE[startColor].main
            : isStar
              ? '#F1F5F9'
              : '#F8FAFC';

          return (
            <g key={`track-${idx}`}>
              <rect
                x={x}
                y={y}
                width="100"
                height="100"
                fill={fill}
                stroke="#CBD5E1"
                strokeWidth="3"
              />
              {isStart && startColor && (
                <g
                  transform={`translate(${x + 50}, ${y + 50}) rotate(${arrowRotationByColor[startColor]})`}
                >
                  <path
                    d="M-24 0 H14 M2 -14 L18 0 L2 14"
                    fill="none"
                    stroke={PALETTE[startColor].textOnMain}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.9"
                  />
                </g>
              )}
              {isStar && (
                <polygon
                  points={starPoints(x + 50, y + 50, 32, 14)}
                  fill="#F59E0B"
                  stroke="#B45309"
                  strokeWidth="3"
                  opacity="0.92"
                />
              )}
            </g>
          );
        })}

        {/* 4 Colored Home Columns */}
        {(['red', 'green', 'yellow', 'blue'] as const).map((color) =>
          HOME_COLUMN_COORDS[color].map((cell, idx) => (
            <rect
              key={`hc-${color}-${idx}`}
              x={cell.col * 100}
              y={cell.row * 100}
              width="100"
              height="100"
              fill={PALETTE[color].main}
              stroke="#E2E8F0"
              strokeWidth="3"
              fillOpacity="0.92"
            />
          ))
        )}

        {/* Entry Indicator Chevrons into Home Columns */}
        <g opacity="0.65">
          {/* Red entry at (7,0) pointing right */}
          <path d="M35 750 H65 M53 738 L67 750 L53 762" fill="none" stroke="#EF4444" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          {/* Green entry at (0,7) pointing down */}
          <path d="M750 35 V65 M738 53 L750 67 L762 53" fill="none" stroke="#22C55E" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          {/* Yellow entry at (7,14) pointing left */}
          <path d="M1465 750 H1435 M1447 738 L1433 750 L1447 762" fill="none" stroke="#CA8A04" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          {/* Blue entry at (14,7) pointing up */}
          <path d="M750 1465 V1435 M738 1447 L750 1433 L762 1447" fill="none" stroke="#3B82F6" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* 4 Corner Home Yards (6x6 each) */}
        {(
          [
            { color: 'red' as const, x: 0, y: 0 },
            { color: 'green' as const, x: 900, y: 0 },
            { color: 'yellow' as const, x: 900, y: 900 },
            { color: 'blue' as const, x: 0, y: 900 },
          ] as const
        ).map(({ color, x, y }) => {
          const isTurn = activeColor === color;
          return (
            <g key={`yard-${color}`}>
              <rect
                x={x}
                y={y}
                width="600"
                height="600"
                fill={PALETTE[color].main}
                stroke="#0F172A"
                strokeWidth="6"
              />
              {/* Active turn bright inner frame */}
              {isTurn && (
                <rect
                  x={x + 14}
                  y={y + 14}
                  width="572"
                  height="572"
                  rx="36"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="12"
                  strokeOpacity="0.9"
                />
              )}
              {/* Inner white panel */}
              <rect
                x={x + 78}
                y={y + 78}
                width="444"
                height="444"
                rx="44"
                fill="#F8FAFC"
                stroke={PALETTE[color].dark}
                strokeWidth="6"
              />
              {/* 4 Recessed Token Pads */}
              {YARD_SLOT_ANCHORS[color].map((slot, sIdx) => (
                <circle
                  key={`pad-${color}-${sIdx}`}
                  cx={slot.col * 100}
                  cy={slot.row * 100}
                  r="58"
                  fill={PALETTE[color].soft}
                  stroke={PALETTE[color].main}
                  strokeWidth="9"
                />
              ))}
            </g>
          );
        })}

        {/* Central 3x3 Home Finish Triangles */}
        <g>
          {/* Red (Left Triangle) */}
          <polygon points="600,600 750,750 600,900" fill={PALETTE.red.main} stroke="#0F172A" strokeWidth="5" />
          {/* Green (Top Triangle) */}
          <polygon points="600,600 900,600 750,750" fill={PALETTE.green.main} stroke="#0F172A" strokeWidth="5" />
          {/* Yellow (Right Triangle) */}
          <polygon points="900,600 900,900 750,750" fill={PALETTE.yellow.main} stroke="#0F172A" strokeWidth="5" />
          {/* Blue (Bottom Triangle) */}
          <polygon points="600,900 900,900 750,750" fill={PALETTE.blue.main} stroke="#0F172A" strokeWidth="5" />

          {/* Center Emblem Medallion */}
          <circle cx="750" cy="750" r="46" fill="#0F172A" stroke="#F8FAFC" strokeWidth="6" />
          <polygon points={starPoints(750, 750, 26, 12)} fill="#FACC15" />
        </g>
      </svg>

      {/* Capture Burst Effect */}
      {captureBurst && (
        <div
          key={captureBurst.id}
          style={{
            left: `${(captureBurst.col / 15) * 100}%`,
            top: `${(captureBurst.row / 15) * 100}%`,
            borderColor: PALETTE[captureBurst.color].main,
          }}
          className="animate-capture-burst pointer-events-none absolute z-30 h-10 w-10 rounded-full border-4"
        />
      )}

      {/* Interactive Animated Tokens Layer */}
      {positionedTokens.map(({ token, anchor, dx, dy, scale, isMovable, isHopping, isCaptureReturning }) => {
        const pal = PALETTE[token.color];
        const tokenPx = Math.max(16, Math.round((boardSizePx / 15) * 0.84));

        return (
          <button
            key={token.id}
            type="button"
            disabled={!isMovable}
            onClick={() => {
              if (isMovable) onSelectToken(token.id);
            }}
            aria-label={`${token.color} token ${token.slotIndex + 1}${isMovable ? ' — tap to move' : ''}`}
            style={{
              left: 0,
              top: 0,
              transform: `translate3d(${anchor.col * cellSizePx}px, ${anchor.row * cellSizePx}px, 0) translate(-50%, -50%)`,
              width: `${tokenPx}px`,
              height: `${tokenPx}px`,
              zIndex: isHopping ? 40 : isMovable ? 30 : 20,
              transition: `transform ${isCaptureReturning ? 350 : 150}ms ${
                isCaptureReturning ? 'cubic-bezier(0.4, 0, 0.2, 1)' : 'cubic-bezier(0.22, 1, 0.36, 1)'
              }`,
            }}
            className={`absolute rounded-full flex items-center justify-center focus:outline-none ${
              isMovable ? 'cursor-pointer' : 'cursor-default'
            }`}
          >
            <span
              className="relative flex h-full w-full items-center justify-center"
              style={{
                transform: `translate3d(${dx * cellSizePx}px, ${dy * cellSizePx}px, 0) scale(${scale})`,
                transition: 'transform 150ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
            {/* Glowing Legal-Move Pulse Ring */}
            {isMovable && (
              <>
                <span
                  className="pointer-events-none absolute -inset-1.5 rounded-full border-[3px] border-white shadow-[0_0_12px_rgba(255,255,255,0.95)] animate-token-ring"
                />
                <span
                  className="pointer-events-none absolute -inset-0.5 rounded-full ring-2 ring-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.9)]"
                />
              </>
            )}

            {/* Glossy Tactile Dome Piece */}
            <span
              ref={(node) => {
                tokenBodyRefs.current[token.id] = node;
              }}
              style={{
                background: pal.tokenGrad,
                boxShadow:
                  '0 3px 6px rgba(15,23,42,0.55), inset 0 2px 3px rgba(255,255,255,0.65), inset 0 -2px 4px rgba(15,23,42,0.35)',
              }}
              className="relative flex h-full w-full items-center justify-center rounded-full border-2 border-white transition-transform duration-150 hover:scale-110 active:scale-95"
            >
              <span className="h-[40%] w-[40%] rounded-full bg-white/85 shadow-inner" />
            </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
