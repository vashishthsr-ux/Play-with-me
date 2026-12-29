import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { PlayerColor } from './types';

const PIP_POSITIONS: Record<number, readonly number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// The cube has front=1, top=2, right=3, left=4, bottom=5, back=6.
// Opposite pairs therefore sum to 7: 1↔6, 2↔5, 3↔4.
const RESTING_ROTATION: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 180, y: 0 },
};

const COLOR_RING: Record<PlayerColor, { ring: string; pip: string; glow: string }> = {
  red: { ring: 'ring-red-400/70', pip: '#DC2626', glow: 'shadow-red-500/35' },
  green: { ring: 'ring-green-400/70', pip: '#16A34A', glow: 'shadow-green-500/35' },
  yellow: { ring: 'ring-yellow-300/80', pip: '#B45309', glow: 'shadow-yellow-400/35' },
  blue: { ring: 'ring-blue-400/70', pip: '#2563EB', glow: 'shadow-blue-500/35' },
};

function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

function cumulativeLandingAngle(current: number, target: number): number {
  const delta = normalizeAngle(target - normalizeAngle(current));
  // Always travel at least two complete revolutions from the resting orientation.
  return current + 720 + delta;
}

function DiceFace({
  value,
  transform,
  pipColor,
}: {
  value: number;
  transform: string;
  pipColor: string;
}) {
  const active = PIP_POSITIONS[value];
  return (
    <div
      className="dice-face bg-gradient-to-br from-white via-slate-50 to-slate-200 border border-slate-300/90"
      style={{ transform }}
      aria-hidden="true"
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {active.includes(idx) && (
            <span
              className="block h-[82%] w-[82%] rounded-full shadow-inner"
              style={{ backgroundColor: value === 6 ? pipColor : '#0F172A' }}
            />
          )}
        </div>
      ))}
    </div>
  );
}

export function Dice3D({
  value,
  rollTargetValue,
  rolling,
  canRoll,
  accentColor,
  onRoll,
}: {
  /** Persistent match face, initializes to 1 and remains unchanged across turns. */
  value: number;
  /** Precomputed result shown only to the animation controller until the roll resolves. */
  rollTargetValue: number | null;
  rolling: boolean;
  canRoll: boolean;
  accentColor: PlayerColor;
  onRoll: () => void;
}) {
  const displayValue = value || 1;
  const style = COLOR_RING[accentColor];
  const half = 23;
  const [rotation, setRotation] = useState(() => RESTING_ROTATION[displayValue]);
  const startedRollRef = useRef(false);

  useEffect(() => {
    if (!rolling) {
      startedRollRef.current = false;
      return;
    }
    if (startedRollRef.current || rollTargetValue === null) return;

    startedRollRef.current = true;
    const target = RESTING_ROTATION[rollTargetValue] ?? RESTING_ROTATION[1];
    setRotation((current) => ({
      x: cumulativeLandingAngle(current.x, target.x),
      y: cumulativeLandingAngle(current.y, target.y),
    }));
  }, [rolling, rollTargetValue]);

  const cubeStyle: CSSProperties = {
    transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
  };

  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={!canRoll || rolling}
      aria-label={canRoll ? 'Roll dice' : `Dice showing ${displayValue}`}
      className={`group relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border bg-slate-900/95 transition-all ${
        canRoll && !rolling
          ? `cursor-pointer border-white/30 ring-2 ${style.ring} shadow-lg ${style.glow} hover:scale-105 active:scale-95`
          : 'cursor-default border-slate-700/70 opacity-95'
      }`}
    >
      {canRoll && !rolling && (
        <span
          className={`pointer-events-none absolute -inset-1 rounded-2xl ring-2 ${style.ring} animate-token-ring`}
        />
      )}
      <span
        aria-hidden="true"
        className={`dice-ground-shadow pointer-events-none absolute bottom-[5px] left-1/2 h-1.5 w-8 -translate-x-1/2 rounded-full bg-black/65 blur-[3px] ${rolling ? 'dice-ground-shadow-rolling' : ''}`}
      />
      <div className={`dice-scene relative z-10 h-12 w-12 ${rolling ? 'dice-lift-rolling' : ''}`}>
        <div className="dice-cube h-12 w-12" style={cubeStyle}>
          <DiceFace value={1} transform={`rotateY(0deg) translateZ(${half}px)`} pipColor={style.pip} />
          <DiceFace value={6} transform={`rotateX(180deg) translateZ(${half}px)`} pipColor={style.pip} />
          <DiceFace value={3} transform={`rotateY(90deg) translateZ(${half}px)`} pipColor={style.pip} />
          <DiceFace value={4} transform={`rotateY(-90deg) translateZ(${half}px)`} pipColor={style.pip} />
          <DiceFace value={2} transform={`rotateX(90deg) translateZ(${half}px)`} pipColor={style.pip} />
          <DiceFace value={5} transform={`rotateX(-90deg) translateZ(${half}px)`} pipColor={style.pip} />
        </div>
      </div>
    </button>
  );
}
