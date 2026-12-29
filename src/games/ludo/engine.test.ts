import { describe, expect, it } from 'vitest';
import {
  advanceTurnAfterSkip,
  applyDiceRoll,
  applyMove,
  createMatchState,
  getAutoMoveOption,
  getColorsForMatch,
  getGlobalOuterIndex,
  getValidMoves,
  HOME_PROGRESS,
  OUTER_TRACK_COORDS,
  resolveTimeExpired,
  SAFE_OUTER_INDICES,
  tickQuickTimer,
} from './engine';
import type { MatchConfig, MatchState } from './types';

function makeConfig(overrides: Partial<MatchConfig> = {}): MatchConfig {
  return {
    mode: 'vs_bots',
    speed: 'classic',
    playerCount: 2,
    humanColor: 'red',
    humanName: 'Manish',
    humanAvatarId: 'crown',
    botNames: ['Maya', 'Liam', 'Zara'],
    ...overrides,
  };
}

describe('Ludo Engine — Geometry, Serialization & Setup', () => {
  it('defines a valid 52-tile outer loop and 8 safe squares', () => {
    expect(OUTER_TRACK_COORDS).toHaveLength(52);
    expect(SAFE_OUTER_INDICES).toHaveLength(8);
    expect(SAFE_OUTER_INDICES).toEqual([0, 8, 13, 21, 26, 34, 39, 47]);
  });

  it('places 2-player matches in diagonally opposite corners', () => {
    expect(getColorsForMatch(2, 'red')).toEqual(['red', 'yellow']);
    expect(getColorsForMatch(2, 'yellow')).toEqual(['yellow', 'red']);
    expect(getColorsForMatch(2, 'green')).toEqual(['green', 'blue']);
    expect(getColorsForMatch(2, 'blue')).toEqual(['blue', 'green']);
  });

  it('keeps MatchState 100% plain JSON-serializable for Firebase RTDB sync', () => {
    const state = createMatchState(makeConfig({ playerCount: 4 }), 1700000000000);
    const rolled = applyDiceRoll(state, 6);
    const moved = applyMove(rolled, 'red-0');
    const roundTripped = JSON.parse(JSON.stringify(moved)) as MatchState;
    expect(roundTripped).toEqual(moved);
  });

  it('creates 4 tokens per player in Classic Mode and 2 tokens per player in Quick Mode', () => {
    const classic = createMatchState(makeConfig({ speed: 'classic', playerCount: 2 }));
    expect(classic.tokensPerPlayer).toBe(4);
    expect(classic.tokens).toHaveLength(8);
    expect(classic.remainingSeconds).toBeNull();

    const quick = createMatchState(makeConfig({ speed: 'quick_5m', playerCount: 2 }));
    expect(quick.tokensPerPlayer).toBe(2);
    expect(quick.tokens).toHaveLength(4);
    expect(quick.remainingSeconds).toBe(300);
  });
});

describe('Ludo Engine — Exact Rules & Edge Cases', () => {
  it('requires a 6 to exit Home Yard and detects zero valid moves otherwise', () => {
    const state = createMatchState(makeConfig());
    const rolled4 = applyDiceRoll(state, 4);
    expect(rolled4.phase).toBe('no_valid_moves');
    expect(rolled4.validMoves).toHaveLength(0);

    const next = advanceTurnAfterSkip(rolled4);
    expect(next.phase).toBe('awaiting_roll');
    expect(next.turnOrder[next.currentTurnIndex]).toBe('yellow');

    const rolled6 = applyDiceRoll(state, 6);
    expect(rolled6.phase).toBe('awaiting_move');
    expect(rolled6.validMoves).toHaveLength(4);
    expect(rolled6.validMoves[0].toProgress).toBe(0);
    expect(rolled6.validMoves[0].unlocksFromYard).toBe(true);
  });

  it('grants a bonus roll on 6 and keeps turn with current player', () => {
    const state = createMatchState(makeConfig());
    const rolled = applyDiceRoll(state, 6);
    const moved = applyMove(rolled, 'red-0');
    expect(moved.turnOrder[moved.currentTurnIndex]).toBe('red');
    expect(moved.phase).toBe('awaiting_roll');
    expect(moved.consecutiveSixes).toBe(1);
    expect(moved.tokens.find((t) => t.id === 'red-0')?.progress).toBe(0);
  });

  it('forfeits ONLY the 3rd consecutive 6 and keeps moves made on the first two 6s', () => {
    let state = createMatchState(makeConfig());

    // 1st 6: unlock red-0 to progress 0
    state = applyDiceRoll(state, 6);
    state = applyMove(state, 'red-0');
    expect(state.tokens.find((t) => t.id === 'red-0')?.progress).toBe(0);
    expect(state.consecutiveSixes).toBe(1);

    // 2nd 6: advance red-0 from 0 to 6
    state = applyDiceRoll(state, 6);
    state = applyMove(state, 'red-0');
    expect(state.tokens.find((t) => t.id === 'red-0')?.progress).toBe(6);
    expect(state.consecutiveSixes).toBe(2);

    // 3rd 6: forfeits ONLY the 3rd roll — red-0 STAYS at progress 6!
    state = applyDiceRoll(state, 6);
    expect(state.phase).toBe('three_sixes_forfeit');
    expect(state.validMoves).toHaveLength(0);
    expect(state.tokens.find((t) => t.id === 'red-0')?.progress).toBe(6);
    expect(state.players.red?.stats.sixesRolled).toBe(3);

    // Advancing turn moves to yellow and resets consecutiveSixes
    const afterSkip = advanceTurnAfterSkip(state);
    expect(afterSkip.turnOrder[afterSkip.currentTurnIndex]).toBe('yellow');
    expect(afterSkip.consecutiveSixes).toBe(0);
    expect(afterSkip.phase).toBe('awaiting_roll');
    expect(afterSkip.tokens.find((t) => t.id === 'red-0')?.progress).toBe(6);
  });

  it('captures opponent tokens on non-safe tiles, awards +20 pts, and grants a bonus roll', () => {
    const state = createMatchState(makeConfig());
    // Place red-0 at progress 1 (global 1) and yellow-0 at global 5 (yellow start=26, progress=31 -> (26+31)%52 = 5)
    state.tokens = state.tokens.map((t) => {
      if (t.id === 'red-0') return { ...t, progress: 1 };
      if (t.id === 'yellow-0') return { ...t, progress: 31 };
      return t;
    });
    expect(getGlobalOuterIndex('yellow', 31)).toBe(5);

    const rolled = applyDiceRoll(state, 4);
    const move = rolled.validMoves.find((m) => m.tokenId === 'red-0')!;
    expect(move.capturesTokenIds).toEqual(['yellow-0']);

    const afterCapture = applyMove(rolled, 'red-0');
    expect(afterCapture.tokens.find((t) => t.id === 'red-0')?.progress).toBe(5);
    expect(afterCapture.tokens.find((t) => t.id === 'yellow-0')?.progress).toBe(-1);
    expect(afterCapture.players.red?.stats.captures).toBe(1);
    expect(afterCapture.players.red?.stats.score).toBe(4 + 20);
    // Bonus roll stays on Red, consecutiveSixes is 0
    expect(afterCapture.turnOrder[afterCapture.currentTurnIndex]).toBe('red');
    expect(afterCapture.consecutiveSixes).toBe(0);
  });

  it('prevents captures on all 8 safe squares (start squares and star squares)', () => {
    const state = createMatchState(makeConfig());
    // Star square at global index 8: red progress 8, yellow progress (8 - 26 + 52) = 34
    state.tokens = state.tokens.map((t) => {
      if (t.id === 'red-0') return { ...t, progress: 5 };
      if (t.id === 'yellow-0') return { ...t, progress: 34 };
      return t;
    });
    expect(getGlobalOuterIndex('yellow', 34)).toBe(8);

    const rolled = applyDiceRoll(state, 3);
    const move = rolled.validMoves.find((m) => m.tokenId === 'red-0')!;
    expect(move.landsOnSafeTile).toBe(true);
    expect(move.landsOnStarTile).toBe(true);
    expect(move.capturesTokenIds).toEqual([]);

    const afterMove = applyMove(rolled, 'red-0');
    expect(afterMove.tokens.find((t) => t.id === 'yellow-0')?.progress).toBe(34);
    expect(afterMove.turnOrder[afterMove.currentTurnIndex]).toBe('yellow');
  });

  it('enforces exact roll to enter Home triangle and grants bonus roll +50 pts on entry', () => {
    const state = createMatchState(makeConfig({ speed: 'classic' }));
    state.tokens = state.tokens.map((t) => (t.id === 'red-0' ? { ...t, progress: 54 } : t));

    // Rolling 3 overshoots 56 -> illegal
    const overshoot = getValidMoves(state.tokens, 'red', 3);
    expect(overshoot).toHaveLength(0);

    // Rolling 2 hits exact 56 -> legal, +50 pts + 2 tile pts, bonus roll
    const rolled2 = applyDiceRoll(state, 2);
    expect(rolled2.validMoves).toHaveLength(1);
    expect(rolled2.validMoves[0].reachesHome).toBe(true);

    const afterHome = applyMove(rolled2, 'red-0');
    expect(afterHome.tokens.find((t) => t.id === 'red-0')?.progress).toBe(HOME_PROGRESS);
    expect(afterHome.players.red?.stats.tokensHome).toBe(1);
    expect(afterHome.players.red?.stats.score).toBe(2 + 50);
    expect(afterHome.turnOrder[afterHome.currentTurnIndex]).toBe('red');
    expect(afterHome.phase).toBe('awaiting_roll');
  });

  it('declares immediate victory when the last token enters Home', () => {
    const state = createMatchState(makeConfig({ speed: 'quick_5m' }));
    state.players.red!.stats.tokensHome = 1;
    state.tokens = state.tokens.map((t) => {
      if (t.id === 'red-0') return { ...t, progress: HOME_PROGRESS };
      if (t.id === 'red-1') return { ...t, progress: 55 };
      return t;
    });

    const rolled = applyDiceRoll(state, 1);
    const finished = applyMove(rolled, 'red-1');
    expect(finished.phase).toBe('finished');
    expect(finished.result?.winnerColor).toBe('red');
    expect(finished.result?.isDraw).toBe(false);
    expect(finished.result?.reason).toBe('all_tokens_home');
  });

  it('identifies single or identically stacked auto-moves cleanly', () => {
    const state = createMatchState(makeConfig());
    const rolled6 = applyDiceRoll(state, 6);
    // All 4 tokens are in yard (-1), so auto-move returns red-0
    expect(getAutoMoveOption(rolled6.validMoves)?.tokenId).toBe('red-0');

    // Move one token out and test two distinct positions
    const state2 = createMatchState(makeConfig());
    state2.tokens = state2.tokens.map((t) => (t.id === 'red-0' ? { ...t, progress: 4 } : t));
    const rolled6b = applyDiceRoll(state2, 6);
    // red-0 is at 4, red-1..3 at -1 -> distinct choices -> no auto-move
    expect(getAutoMoveOption(rolled6b.validMoves)).toBeNull();
  });
});

describe('Ludo Engine — Quick 5-Minute Mode Tie-Breaking', () => {
  it('wins by highest score when timer expires', () => {
    const state = createMatchState(makeConfig({ speed: 'quick_5m' }));
    state.players.red!.stats.score = 65;
    state.players.yellow!.stats.score = 40;
    state.remainingSeconds = 1;

    const ended = tickQuickTimer(state);
    expect(ended.phase).toBe('finished');
    expect(ended.result?.winnerColor).toBe('red');
    expect(ended.result?.isDraw).toBe(false);
    expect(ended.result?.reason).toBe('time_expired');
  });

  it('breaks score ties by most tokens Home, then most captures, else Draw', () => {
    // Tie on score -> broken by tokensHome
    const s1 = createMatchState(makeConfig({ speed: 'quick_5m' }));
    s1.players.red!.stats = { score: 80, tokensHome: 1, captures: 0, sixesRolled: 1, tilesMoved: 30 };
    s1.players.yellow!.stats = { score: 80, tokensHome: 0, captures: 2, sixesRolled: 1, tilesMoved: 40 };
    const r1 = resolveTimeExpired(s1);
    expect(r1.result?.winnerColor).toBe('red');
    expect(r1.result?.isDraw).toBe(false);

    // Tie on score & tokensHome -> broken by captures
    const s2 = createMatchState(makeConfig({ speed: 'quick_5m' }));
    s2.players.red!.stats = { score: 80, tokensHome: 1, captures: 0, sixesRolled: 2, tilesMoved: 30 };
    s2.players.yellow!.stats = { score: 80, tokensHome: 1, captures: 1, sixesRolled: 1, tilesMoved: 10 };
    const r2 = resolveTimeExpired(s2);
    expect(r2.result?.winnerColor).toBe('yellow');
    expect(r2.result?.isDraw).toBe(false);

    // Tie on score, tokensHome, AND captures -> Draw
    const s3 = createMatchState(makeConfig({ speed: 'quick_5m' }));
    s3.players.red!.stats = { score: 80, tokensHome: 1, captures: 1, sixesRolled: 2, tilesMoved: 10 };
    s3.players.yellow!.stats = { score: 80, tokensHome: 1, captures: 1, sixesRolled: 1, tilesMoved: 10 };
    const r3 = resolveTimeExpired(s3);
    expect(r3.result?.winnerColor).toBeNull();
    expect(r3.result?.isDraw).toBe(true);
    expect(r3.result?.tiedColors).toEqual(['red', 'yellow']);
    expect(r3.result?.reason).toBe('time_expired_draw');
  });
});
