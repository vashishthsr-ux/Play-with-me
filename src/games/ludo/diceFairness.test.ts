import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  advanceTurnAfterSkip,
  applyDiceRoll,
  applyMove,
  createMatchState,
  getSixProbability,
  rollFairDice,
  rollRandomDice,
} from './engine';
import type { MatchConfig } from './types';

const config: MatchConfig = {
  mode: 'vs_bots',
  speed: 'classic',
  playerCount: 2,
  humanColor: 'red',
  humanName: 'Human',
  humanAvatarId: 'crown',
  botNames: ['Bot'],
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Persistent die-face state', () => {
  it('starts at 1 and preserves the last result when the next player takes a turn', () => {
    const initial = createMatchState(config, 1700000000000);
    expect(initial.lastDiceValue).toBe(1);

    const rolled = applyDiceRoll(initial, 4);
    expect(rolled.lastDiceValue).toBe(4);
    const nextTurn = advanceTurnAfterSkip(rolled);
    expect(nextTurn.lastDiceValue).toBe(4);
    expect(nextTurn.diceValue).toBeNull();
    expect(JSON.parse(JSON.stringify(nextTurn))).toEqual(nextTurn);
  });

  it('keeps the resting face after a legal move ends a normal turn', () => {
    const initial = createMatchState(config, 1700000000000);
    initial.tokens[0].progress = 0;
    const rolled = applyDiceRoll(initial, 2);
    const moved = applyMove(rolled, 'red-0');

    expect(moved.currentTurnIndex).toBe(1);
    expect(moved.lastDiceValue).toBe(2);
    expect(moved.diceValue).toBeNull();
    expect(JSON.parse(JSON.stringify(moved))).toEqual(moved);
  });
});

describe('Unbiased base dice and protection odds', () => {
  it('maps six equal injected RNG intervals to all six faces', () => {
    const samples = [0, 0.17, 0.34, 0.51, 0.68, 0.85];
    expect(samples.map((sample) => rollRandomDice(() => sample))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('rejects the biased uint32 tail before selecting a base face, including six', () => {
    const values = [0xffff_ffff, 0xffff_fffe, 5];
    const getRandomValues = vi.fn((sample: Uint32Array) => {
      sample[0] = values.shift()!;
      return sample;
    });
    vi.stubGlobal('crypto', { getRandomValues });

    expect(rollRandomDice()).toBe(6);
    expect(getRandomValues).toHaveBeenCalledTimes(3);
  });

  it('rejects the biased tail of the equally distributed protected 1–5 outcomes', () => {
    const state = createMatchState(config);
    const values = [0x8000_0000, 0xffff_ffff, 4];
    const getRandomValues = vi.fn((sample: Uint32Array) => {
      sample[0] = values.shift()!;
      return sample;
    });
    vi.stubGlobal('crypto', { getRandomValues });

    expect(rollFairDice(state)).toBe(5);
    expect(getRandomValues).toHaveBeenCalledTimes(3);
  });

  it('falls back to Math.random when crypto is absent or throws', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    vi.stubGlobal('crypto', undefined);
    expect(rollRandomDice()).toBe(6);

    const state = createMatchState(config);
    vi.stubGlobal('crypto', {
      getRandomValues: vi.fn(() => { throw new Error('Crypto unavailable'); }),
    });
    expect(rollRandomDice()).toBe(6);
    state.tokens[0].progress = 0;
    state.players.red!.turnsWithoutSix = 4;
    expect(rollFairDice(state)).toBe(5);
  });

  it('uses the specified escalating locked-yard six chances and guarantees turn five', () => {
    const state = createMatchState(config);
    expect(getSixProbability(state, 'red')).toBe(0.25);
    state.players.red!.turnsWithoutSix = 1;
    expect(getSixProbability(state, 'red')).toBe(0.25);
    state.players.red!.turnsWithoutSix = 2;
    expect(getSixProbability(state, 'red')).toBe(0.35);
    state.players.red!.turnsWithoutSix = 3;
    expect(getSixProbability(state, 'red')).toBe(0.5);
    state.players.red!.turnsWithoutSix = 4;
    expect(getSixProbability(state, 'red')).toBe(1);
    expect(rollFairDice(state, () => 0.999)).toBe(6);
  });

  it('keeps normal odds at 1/6 until four misses, then adds 5 points per extra missed turn up to 40%', () => {
    const state = createMatchState(config);
    state.tokens[0].progress = 0;
    expect(getSixProbability(state, 'red')).toBe(1 / 6);
    state.players.red!.turnsWithoutSix = 3;
    expect(getSixProbability(state, 'red')).toBe(1 / 6);
    state.players.red!.turnsWithoutSix = 4;
    expect(getSixProbability(state, 'red')).toBeCloseTo(1 / 6 + 0.05);
    state.players.red!.turnsWithoutSix = 5;
    expect(getSixProbability(state, 'red')).toBeCloseTo(1 / 6 + 0.1);
    state.players.red!.turnsWithoutSix = 7;
    expect(getSixProbability(state, 'red')).toBeCloseTo(1 / 6 + 0.2);
    state.players.red!.turnsWithoutSix = 8;
    expect(getSixProbability(state, 'red')).toBe(0.4);
    state.players.red!.turnsWithoutSix = 20;
    expect(getSixProbability(state, 'red')).toBe(0.4);
  });

  it('keeps outcomes 1–5 evenly split when a six is boosted and suppresses boost after a same-turn six', () => {
    const state = createMatchState(config);
    state.tokens[0].progress = 0;
    state.players.red!.turnsWithoutSix = 8;
    const nonSixResults = [0, 0.2, 0.4, 0.6, 0.8].map((pick) => {
      const values = [0.5, pick];
      return rollFairDice(state, () => values.shift() ?? 0);
    });
    expect(nonSixResults).toEqual([1, 2, 3, 4, 5]);

    state.tokens[0].progress = -1;
    state.players.red!.turnsWithoutSix = 4;
    state.consecutiveSixes = 1;
    expect(rollFairDice(state, () => 0)).toBe(1);
  });

  it('resets turnsWithoutSix on six and increments it on non-six rolls for humans and bots', () => {
    const state = createMatchState(config);
    state.players.red!.turnsWithoutSix = 3;
    expect(applyDiceRoll(state, 6).players.red?.turnsWithoutSix).toBe(0);

    const humanNoSix = createMatchState(config);
    const humanAfterSkip = advanceTurnAfterSkip(applyDiceRoll(humanNoSix, 2));
    expect(humanAfterSkip.players.red?.turnsWithoutSix).toBe(1);

    const bot = createMatchState(config);
    bot.currentTurnIndex = 1;
    const botRolled = applyDiceRoll(bot, 3);
    expect(botRolled.players.yellow?.turnsWithoutSix).toBe(1);
  });

  it('counts non-six attempts across a capture bonus and resets on the next six', () => {
    const state = createMatchState(config);
    state.tokens.find((token) => token.id === 'red-0')!.progress = 0;
    state.tokens.find((token) => token.id === 'yellow-0')!.progress = 27;

    const captured = applyMove(applyDiceRoll(state, 1), 'red-0');
    expect(captured.lastEvent.type).toBe('capture');
    expect(captured.currentTurnIndex).toBe(0);
    expect(captured.turnNumber).toBe(1);
    expect(captured.players.red?.turnsWithoutSix).toBe(1);

    const bonus = applyDiceRoll(captured, 2);
    expect(bonus.players.red?.turnsWithoutSix).toBe(2);
    expect(applyDiceRoll(captured, 6).players.red?.turnsWithoutSix).toBe(0);
    expect(JSON.parse(JSON.stringify(bonus))).toEqual(bonus);
  });
});
