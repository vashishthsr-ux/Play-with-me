export type GameStatus = 'live' | 'coming_soon';

export type GameIconKey = 'ludo' | 'snakes-and-ladders' | 'dots-and-boxes';

export interface GameRegistryEntry {
  id: string;
  name: string;
  route: string;
  icon: GameIconKey;
  description: string;
  playersLabel: string;
  durationLabel: string;
  status: GameStatus;
  modeLabel?: string;
}

export const GAME_REGISTRY: readonly GameRegistryEntry[] = [
  {
    id: 'ludo',
    name: 'Ludo',
    route: '/games/ludo',
    icon: 'ludo',
    description:
      'Classic 15×15 board with smart AI bots, Pass & Play, and a fast 5-Minute Quick Mode.',
    playersLabel: '2–4 Players',
    durationLabel: '5–15 min',
    status: 'live',
  },
  {
    id: 'snakes-and-ladders',
    name: 'Snakes & Ladders',
    route: '/games/snakes-and-ladders',
    icon: 'snakes-and-ladders',
    description:
      'Climb lucky ladders, dodge sneaky serpents, and race to tile 100 in rapid-fire matches.',
    playersLabel: '2–4 Players',
    durationLabel: '3–8 min',
    status: 'live',
    modeLabel: 'Offline · Bots & Pass & Play',
  },
  {
    id: 'dots-and-boxes',
    name: 'Dots & Boxes',
    route: '/games/dots-and-boxes',
    icon: 'dots-and-boxes',
    description:
      'Connect adjacent dots, trigger chain combos, and claim more neon boxes than your rival.',
    playersLabel: '2–4 Players',
    durationLabel: '2–5 min',
    status: 'live',
    modeLabel: 'Offline · Bots & Pass & Play',
  },
] as const;
