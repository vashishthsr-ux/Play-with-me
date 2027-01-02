import { describe, expect, it } from 'vitest';
import { chooseDotsBotEdge, simulateOpenedChainLength } from './botAI';
import { applyDotsEdgeMove, createDotsMatchState, edgeId } from './engine';

describe('Dots & Boxes engine & Smart AI', () => {
  it('supports double-box capture, bonus turn, and streak tracking', () => {
    let state = createDotsMatchState({
      mode: 'pass_and_play',
      playerCount: 2,
      gridSize: 3,
      botDifficulty: 'smart',
      humanName: 'Alice',
      humanAvatarId: 'crown',
    });

    // Build 3 sides around box (0,0) and box (0,1), sharing vertical edge v:0:1
    state.edges[edgeId('h', 0, 0)] = 'red';
    state.edges[edgeId('h', 1, 0)] = 'blue';
    state.edges[edgeId('v', 0, 0)] = 'red';
    state.edges[edgeId('h', 0, 1)] = 'blue';
    state.edges[edgeId('h', 1, 1)] = 'red';
    state.edges[edgeId('v', 0, 2)] = 'blue';

    const outcome = applyDotsEdgeMove(state, edgeId('v', 0, 1));
    expect(outcome.capturedBoxIds).toEqual(['b:0:0', 'b:0:1']);
    expect(outcome.grantedBonusTurn).toBe(true);
    expect(outcome.state.currentTurnIndex).toBe(0);
    expect(outcome.state.players.red?.score).toBe(2);
    expect(outcome.state.players.red?.bestStreak).toBe(2);
  });

  it('detects a Draw cleanly on an even-sized 4x4 grid', () => {
    let state = createDotsMatchState({
      mode: 'pass_and_play',
      playerCount: 2,
      gridSize: 4,
      botDifficulty: 'easy',
      humanName: 'Alice',
      humanAvatarId: 'crown',
    });

    // Mark 15 of 16 boxes claimed (7 red, 8 blue) with one last box (3,3) missing bottom edge
    for (const k of Object.keys(state.edges)) {
      state.edges[k] = 'blue';
    }
    const lastEdge = edgeId('h', 4, 3);
    state.edges[lastEdge] = null;

    let idx = 0;
    for (const bKey of Object.keys(state.boxes)) {
      if (bKey === 'b:3:3') {
        state.boxes[bKey] = null;
      } else {
        state.boxes[bKey] = idx < 7 ? 'red' : 'blue';
        idx += 1;
      }
    }
    state.players.red!.score = 7;
    state.players.blue!.score = 8;
    state.claimedBoxCount = 15;
    state.currentTurnIndex = 0; // Red completes the final box to tie 8-8

    const outcome = applyDotsEdgeMove(state, lastEdge);
    expect(outcome.finished).toBe(true);
    expect(outcome.state.result?.isDraw).toBe(true);
    expect(outcome.state.result?.winnerColor).toBeNull();
    expect(outcome.state.result?.tiedColors).toEqual(['red', 'blue']);
  });

  it('Smart Bot prioritizes 2-box capture > 1-box capture > safe edge > shortest chain sacrifice', () => {
    const state = createDotsMatchState({
      mode: 'vs_bots',
      playerCount: 2,
      gridSize: 3,
      botDifficulty: 'smart',
      humanName: 'Alice',
      humanAvatarId: 'crown',
    });

    // 1. Setup both a 1-box capture (at b:2:2 via h:3:2) and a 2-box capture (at v:0:1)
    state.edges[edgeId('h', 0, 0)] = 'red';
    state.edges[edgeId('h', 1, 0)] = 'red';
    state.edges[edgeId('v', 0, 0)] = 'red';
    state.edges[edgeId('h', 0, 1)] = 'red';
    state.edges[edgeId('h', 1, 1)] = 'red';
    state.edges[edgeId('v', 0, 2)] = 'red';

    state.edges[edgeId('h', 2, 2)] = 'blue';
    state.edges[edgeId('v', 2, 2)] = 'blue';
    state.edges[edgeId('v', 2, 3)] = 'blue';

    expect(chooseDotsBotEdge(state, () => 0)).toBe(edgeId('v', 0, 1));

    // 2. Endgame shortest-chain simulation:
    // Create two remaining disconnected regions on a 3x3 board:
    // - A 1-box chain at (0,0) with top & left already drawn (missing h:1:0 and v:0:1) -> wait, if v:0:1 is drawn, chain=1
    // - A 3-box chain along row 2: (2,0)-(2,1)-(2,2)
    const endgame = createDotsMatchState({
      mode: 'vs_bots',
      playerCount: 2,
      gridSize: 3,
      botDifficulty: 'smart',
      humanName: 'Alice',
      humanAvatarId: 'crown',
    });
    for (const k of Object.keys(endgame.edges)) {
      endgame.edges[k] = 'red';
    }
    // Leave 1-box sacrifice open at (0,0): missing h:0:0 and v:0:0 (opening either gives 1 box)
    endgame.edges[edgeId('h', 0, 0)] = null;
    endgame.edges[edgeId('v', 0, 0)] = null;

    // Leave 3-box corridor open on row 2: missing v:2:0, v:2:1, v:2:2, v:2:3 (opening any gives all 3 boxes)
    endgame.edges[edgeId('v', 2, 0)] = null;
    endgame.edges[edgeId('v', 2, 1)] = null;
    endgame.edges[edgeId('v', 2, 2)] = null;
    endgame.edges[edgeId('v', 2, 3)] = null;

    expect(simulateOpenedChainLength(endgame.edges, edgeId('h', 0, 0), 3)).toBe(1);
    expect(simulateOpenedChainLength(endgame.edges, edgeId('v', 2, 0), 3)).toBe(3);

    const smartSacrifice = chooseDotsBotEdge(endgame, () => 0);
    expect([edgeId('h', 0, 0), edgeId('v', 0, 0)]).toContain(smartSacrifice);
  });
});
