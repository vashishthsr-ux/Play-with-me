import type { PlayerColor } from './types';

const PIP_POSITIONS: Record<number, readonly number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const FACE_TRANSFORMS: Record<number, string> = {
  1: 'rotateX(0deg) rotateY(0deg)',
  2: 'rotateX(-90deg) rotateY(0deg)',
  3: 'rotateX(0deg) rotateY(-90deg)',
  4: 'rotateX(0deg) rotateY(90deg)',
  5: 'rotateX(90deg) rotateY(0deg)',
  6: 'rotateX(180deg) rotateY(0deg)',
};

const COLOR_RING: Record<PlayerColor, { ring: string; pip: string; glow: string }> = {
  red: { ring: 'ring-red-400/70', pip: '#DC2626', glow: 'shadow-red-500/35' },
  green: { ring: 'ring-green-400/70', pip: '#16A34A', glow: 'shadow-green-500/35' },
  yellow: { ring: 'ring-yellow-300/80', pip: '#B45309', glow: 'shadow-yellow-400/35' },
  blue: { ring: 'ring-blue-400/70', pip: '#2563EB', glow: 'shadow-blue-500/35' },
};

function DiceFace({
  value,
  transform,
  pipColor,
}: {
  value: number;
  transform: string;
  pipColor: string;
}) {
  const active = PIP_POSITIONS[value] ?? [];
  return (
    <div
      className="dice-face bg-gradient-to-br from-white via-slate-50 to-slate-200 border border-slate-300/90"
      style={{ transform }}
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
  rolling,
  canRoll,
  accentColor,
  onRoll,
}: {
  value: number | null;
  rolling: boolean;
  canRoll: boolean;
  accentColor: PlayerColor;
  onRoll: () => void;
}) {
  const displayValue = value ?? 6;
  const style = COLOR_RING[accentColor];
  const half = 24; // 48px cube

  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={!canRoll || rolling}
      aria-label={canRoll ? 'Roll dice' : `Dice showing ${displayValue}`}
      className={`group relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border bg-slate-900/95 transition-all ${
        canRoll && !rolling
          ? `cursor-pointer border-white/30 ring-2 ${style.ring} shadow-lg ${style.glow} hover:scale-105 active:scale-95`
          : 'cursor-default border-slate-700/70 opacity-90'
      }`}
    >
      {canRoll && !rolling && (
        <span
          className={`pointer-events-none absolute -inset-1 rounded-2xl ring-2 ${style.ring} animate-token-ring`}
        />
      )}
      <div className="dice-scene h-12 w-12 flex items-center justify-center">
        <div
          className={`dice-cube h-12 w-12 ${rolling ? 'dice-cube-rolling' : ''}`}
          style={
            rolling
              ? undefined
              : {
                  transform: FACE_TRANSFORMS[displayValue] ?? FACE_TRANSFORMS[1],
                }
          }
        >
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
