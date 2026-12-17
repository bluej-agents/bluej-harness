import { describe, expect, it } from 'vitest';
import {
  attackEnemy,
  canUndoMove,
  createGame,
  endTurn,
  getReachableTiles,
  movePlayer,
  undoMove,
  type GameState,
  type TileType
} from '../index.ts';

function makeUndoState(overrides: Partial<GameState> = {}): GameState {
  const emptyTiles: TileType[][] = [
    ['floor', 'floor', 'floor', 'floor', 'floor'],
    ['floor', 'floor', 'floor', 'floor', 'floor'],
    ['floor', 'floor', 'floor', 'floor', 'floor'],
    ['floor', 'floor', 'floor', 'floor', 'floor'],
    ['floor', 'floor', 'floor', 'floor', 'floor']
  ];

  return {
    seed: 42,
    width: 5,
    height: 5,
    tiles: emptyTiles,
    cores: [
      { id: 'core-1', pos: { x: 1, y: 4 }, hp: 2, maxHp: 2 },
      { id: 'core-2', pos: { x: 3, y: 4 }, hp: 2, maxHp: 2 }
    ],
    player: {
      id: 'vanguard',
      name: 'Vanguard',
      pos: { x: 2, y: 3 },
      hp: 4,
      maxHp: 4,
      moveRange: 2,
      attackDamage: 1
    },
    enemies: [
      {
        id: 'drone-1',
        kind: 'drone',
        name: 'Drone #1',
        pos: { x: 2, y: 2 },
        hp: 2,
        maxHp: 2,
        moveRange: 1,
        attackDamage: 1
      }
    ],
    intents: [],
    turn: 1,
    phase: 'player_turn',
    hasMoved: false,
    hasAttacked: false,
    moveUndoStack: [],
    log: [{ type: 'turn_start', turn: 1 }],
    ...overrides
  };
}

describe('Slice 2-B.2 — Turn Move Undo Stack', () => {
  it('undoes player movement before attacking, restores reachable tiles, and supports move->undo->re-move', () => {
    const initial = createGame(42);
    expect(canUndoMove(initial)).toBe(false);

    const movedA = movePlayer(initial, { x: 1, y: 3 });
    expect(movedA.ok).toBe(true);
    expect(movedA.state.player.pos).toEqual({ x: 1, y: 3 });
    expect(movedA.state.hasMoved).toBe(true);
    expect(canUndoMove(movedA.state)).toBe(true);

    const undoneA = undoMove(movedA.state);
    expect(undoneA.ok).toBe(true);
    expect(undoneA.state.player.pos).toEqual({ x: 2, y: 3 });
    expect(undoneA.state.hasMoved).toBe(false);
    expect(undoneA.state.intents).toEqual(initial.intents);
    expect(canUndoMove(undoneA.state)).toBe(false);
    expect(getReachableTiles(undoneA.state).length).toBeGreaterThan(0);
    expect(movedA.state.player.pos).toEqual({ x: 1, y: 3 }); // prior state immutable
    expect(undoneA.events).toEqual([
      { type: 'player_move_undo', from: { x: 1, y: 3 }, to: { x: 2, y: 3 } }
    ]);

    // Move to a different tile and undo again in the same turn
    const movedB = movePlayer(undoneA.state, { x: 3, y: 3 });
    expect(movedB.ok).toBe(true);
    expect(canUndoMove(movedB.state)).toBe(true);

    const undoneB = undoMove(movedB.state);
    expect(undoneB.ok).toBe(true);
    expect(undoneB.state.player.pos).toEqual({ x: 2, y: 3 });
    expect(undoneB.state.hasMoved).toBe(false);
  });

  it('rejects undo when no move has been made or undo is called twice', () => {
    const initial = createGame(42);
    const fail1 = undoMove(initial);
    expect(fail1).toMatchObject({ ok: false, error: 'NOTHING_TO_UNDO' });
    expect(fail1.state).toBe(initial);

    const moved = movePlayer(initial, { x: 1, y: 3 });
    const undone = undoMove(moved.state);
    const fail2 = undoMove(undone.state);
    expect(fail2).toMatchObject({ ok: false, error: 'NOTHING_TO_UNDO' });
    expect(fail2.state).toBe(undone.state);
  });

  it('locks undo once the player attacks (both Move->Attack and Attack->Move orders)', () => {
    const state = makeUndoState();

    // Move -> Attack -> Undo rejected
    const moved = movePlayer(state, { x: 1, y: 2 });
    expect(moved.ok).toBe(true);
    expect(canUndoMove(moved.state)).toBe(true);

    const attacked = attackEnemy(moved.state, { x: 2, y: 2 });
    expect(attacked.ok).toBe(true);
    expect(canUndoMove(attacked.state)).toBe(false);
    expect(undoMove(attacked.state)).toMatchObject({
      ok: false,
      error: 'CANNOT_UNDO_AFTER_ATTACK'
    });

    // Attack -> Move -> Undo also rejected (movement undo is strictly pre-attack)
    const attackedFirst = attackEnemy(state, { x: 2, y: 2 });
    expect(attackedFirst.ok).toBe(true);
    const movedAfter = movePlayer(attackedFirst.state, { x: 3, y: 3 });
    expect(movedAfter.ok).toBe(true);
    expect(canUndoMove(movedAfter.state)).toBe(false);
    expect(undoMove(movedAfter.state)).toMatchObject({
      ok: false,
      error: 'CANNOT_UNDO_AFTER_ATTACK'
    });
  });

  it('clears the undo stack on endTurn and rejects undo on terminal phases', () => {
    const initial = createGame(42);
    const moved = movePlayer(initial, { x: 1, y: 3 });
    expect(canUndoMove(moved.state)).toBe(true);

    const nextTurn = endTurn(moved.state);
    expect(nextTurn.ok).toBe(true);
    expect(canUndoMove(nextTurn.state)).toBe(false);
    expect(undoMove(nextTurn.state)).toMatchObject({ ok: false, error: 'NOTHING_TO_UNDO' });

    // Terminal lock
    const victoryState = makeUndoState({ phase: 'victory' });
    expect(canUndoMove(victoryState)).toBe(false);
    expect(undoMove(victoryState)).toMatchObject({ ok: false, error: 'GAME_OVER' });
  });
});
