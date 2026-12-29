import { describe, expect, it } from 'vitest';
import { chooseBotMove, getBotThinkDelayMs, pickBotNames } from './botAI';
import { applyDiceRoll, createMatchState } from './engine';
import type { MatchConfig } from './types';

function makeBotState(overrides: Partial<MatchConfig> = {}) {
  return createMatchState({
    mode: 'vs_bots',
    speed: 'classic',
    playerCount: 2,
    humanColor: 'red',
    humanName: 'Manish',
    humanAvatarId: 'crown',
    botNames: ['Maya'],
    ...overrides,
  });
}

describe('Ludo Bot AI — 5-Tier Heuristic Priority', () => {
  it('picks distinct casual names and realistic 800-1400ms thinking delays', () => {
    const names = pickBotNames(3, 'Maya');
    expect(names).toHaveLength(3);
    expect(new Set(names).size).toBe(3);
    expect(names).not.toContain('Maya');

    for (let i = 0; i < 20; i++) {
      const delay = getBotThinkDelayMs();
      expect(delay).toBeGreaterThanOrEqual(800);
      expect(delay).toBeLessThanOrEqual(1400);
    }
  });

  it('Priority 1 > 2: prefers exact Home entry over capturing an opponent', () => {
    const state = makeBotState();
    state.tokens = state.tokens.map((t) => {
      if (t.id === 'red-0') return { ...t, progress: 52 }; // +4 = 56 (Home)
      if (t.id === 'red-1') return { ...t, progress: 1 };  // +4 = 5 (Captures yellow-0)
      if (t.id === 'yellow-0') return { ...t, progress: 31 }; // global 5
      return t;
    });
    const rolled = applyDiceRoll(state, 4);
    expect(chooseBotMove(rolled)?.tokenId).toBe('red-0');
  });

  it('Priority 2 > 3: prefers capturing an opponent over landing on a Safe Star tile', () => {
    const state = makeBotState();
    state.tokens = state.tokens.map((t) => {
      if (t.id === 'red-0') return { ...t, progress: 1 }; // +4 = 5 (Captures yellow-0)
      if (t.id === 'red-1') return { ...t, progress: 4 }; // +4 = 8 (Star safe tile)
      if (t.id === 'yellow-0') return { ...t, progress: 31 }; // global 5
      return t;
    });
    const rolled = applyDiceRoll(state, 4);
    expect(chooseBotMove(rolled)?.tokenId).toBe('red-0');
  });

  it('Priority 3 > 4: prefers escaping danger or hitting a Safe Star over unlocking from Yard on a 6', () => {
    const state = makeBotState();
    // red-0 at progress 2 -> +6 = 8 (Safe Star tile); red-1 in yard (-1)
    state.tokens = state.tokens.map((t) => {
      if (t.id === 'red-0') return { ...t, progress: 2 };
      return t;
    });
    const rolled = applyDiceRoll(state, 6);
    expect(chooseBotMove(rolled)?.tokenId).toBe('red-0');
  });

  it('Priority 4 > 5: prefers unlocking a token from Home Yard on a 6 over advancing a safe furthest token', () => {
    const state = makeBotState();
    // red-0 at progress 10 (no danger, +6 = 16 not star); red-1..3 in yard (-1)
    state.tokens = state.tokens.map((t) => {
      if (t.id === 'red-0') return { ...t, progress: 10 };
      return t;
    });
    const rolled = applyDiceRoll(state, 6);
    const picked = chooseBotMove(rolled);
    expect(picked?.unlocksFromYard).toBe(true);
  });

  it('Priority 5: advances the token furthest along the track when no higher priority applies', () => {
    const state = makeBotState();
    state.tokens = state.tokens.map((t) => {
      if (t.id === 'red-0') return { ...t, progress: 10 };
      if (t.id === 'red-1') return { ...t, progress: 28 };
      return t;
    });
    const rolled = applyDiceRoll(state, 3);
    expect(chooseBotMove(rolled)?.tokenId).toBe('red-1');
  });
});
