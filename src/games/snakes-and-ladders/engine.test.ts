import { describe, expect, it } from 'vitest';
import {
  applySnakesTurnOutcome,
  createSnakesMatchState,
  LADDERS,
  resolveSnakesRoll,
  rollFairDie,
  SNAKES,
  tileToGridCoord,
} from './engine';

describe('Snakes & Ladders engine', () => {
  it('defines the exact 8 ladders and 8 snakes and classic 10x10 zigzag coordinates', () => {
    expect(LADDERS).toHaveLength(8);
    expect(SNAKES).toHaveLength(8);

    expect(tileToGridCoord(1)).toEqual({ row: 9, col: 0 });
    expect(tileToGridCoord(10)).toEqual({ row: 9, col: 9 });
    expect(tileToGridCoord(11)).toEqual({ row: 8, col: 9 });
    expect(tileToGridCoord(20)).toEqual({ row: 8, col: 0 });
    expect(tileToGridCoord(100)).toEqual({ row: 0, col: 0 });
  });

  it('applies ladder climbs and snake slides and tracks player stats', () => {
    let state = createSnakesMatchState({
      mode: 'vs_bots',
      playerCount: 2,
      finishRule: 'exact_100',
      humanName: 'Alice',
      humanAvatarId: 'crown',
    });

    // From tile 0, rolling 4 hits ladder 4 -> 14
    const ladderOutcome = resolveSnakesRoll(state, 4);
    expect(ladderOutcome.stepPath).toEqual([1, 2, 3, 4]);
    expect(ladderOutcome.jump).toEqual({ from: 4, to: 14, kind: 'ladder' });
    expect(ladderOutcome.finalTile).toBe(14);
    state = applySnakesTurnOutcome(state, ladderOutcome);
    expect(state.players.red?.tile).toBe(14);
    expect(state.players.red?.stats.laddersClimbed).toBe(1);

    // Move blue to 15 and roll 2 -> 17 -> snake 17 -> 7
    state = {
      ...state,
      players: { ...state.players, blue: { ...state.players.blue!, tile: 15 } },
    };
    const snakeOutcome = resolveSnakesRoll(state, 2);
    expect(snakeOutcome.jump).toEqual({ from: 17, to: 7, kind: 'snake' });
    expect(snakeOutcome.finalTile).toBe(7);
    state = applySnakesTurnOutcome(state, snakeOutcome);
    expect(state.players.blue?.tile).toBe(7);
    expect(state.players.blue?.stats.snakesHit).toBe(1);
  });

  it('handles Exact 100 overshoot skip vs Bounce Back (including bouncing onto 99 -> 78)', () => {
    const exactState = createSnakesMatchState({
      mode: 'pass_and_play',
      playerCount: 2,
      finishRule: 'exact_100',
      humanName: 'P1',
      humanAvatarId: 'crown',
    });
    exactState.players.red!.tile = 98;

    const overshootExact = resolveSnakesRoll(exactState, 4);
    expect(overshootExact.overshotExact).toBe(true);
    expect(overshootExact.finalTile).toBe(98);
    expect(overshootExact.nextTurnIndex).toBe(1);

    const bounceState = createSnakesMatchState({
      mode: 'pass_and_play',
      playerCount: 2,
      finishRule: 'bounce_back',
      humanName: 'P1',
      humanAvatarId: 'crown',
    });
    bounceState.players.red!.tile = 98;

    // 98 + 3 -> hops 99, 100, 99 -> hits snake 99 -> 78
    const bounceOutcome = resolveSnakesRoll(bounceState, 3);
    expect(bounceOutcome.bouncedBack).toBe(true);
    expect(bounceOutcome.stepPath).toEqual([99, 100, 99]);
    expect(bounceOutcome.landedTile).toBe(99);
    expect(bounceOutcome.jump).toEqual({ from: 99, to: 78, kind: 'snake' });
    expect(bounceOutcome.finalTile).toBe(78);
  });

  it('grants bonus rolls on 6 and forfeits only the 3rd consecutive 6', () => {
    let state = createSnakesMatchState({
      mode: 'pass_and_play',
      playerCount: 2,
      finishRule: 'exact_100',
      humanName: 'P1',
      humanAvatarId: 'crown',
    });

    const first6 = resolveSnakesRoll(state, 6);
    expect(first6.grantsBonusRoll).toBe(true);
    expect(first6.finalTile).toBe(6);
    state = applySnakesTurnOutcome(state, first6);
    expect(state.currentTurnIndex).toBe(0);
    expect(state.consecutiveSixes).toBe(1);

    const second6 = resolveSnakesRoll(state, 6);
    expect(second6.grantsBonusRoll).toBe(true);
    expect(second6.finalTile).toBe(12);
    state = applySnakesTurnOutcome(state, second6);
    expect(state.currentTurnIndex).toBe(0);
    expect(state.consecutiveSixes).toBe(2);

    const third6 = resolveSnakesRoll(state, 6);
    expect(third6.forfeitedThirdSix).toBe(true);
    expect(third6.finalTile).toBe(12); // first two 6s stay!
    state = applySnakesTurnOutcome(state, third6);
    expect(state.players.red?.tile).toBe(12);
    expect(state.currentTurnIndex).toBe(1);
    expect(state.consecutiveSixes).toBe(0);
  });

  it('produces valid 1..6 die values', () => {
    for (let i = 0; i < 40; i += 1) {
      const val = rollFairDie();
      expect(val).toBeGreaterThanOrEqual(1);
      expect(val).toBeLessThanOrEqual(6);
    }
  });
});
