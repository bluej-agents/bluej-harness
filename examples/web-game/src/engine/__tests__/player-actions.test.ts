import { describe, expect, it } from 'vitest';
import {
  attackEnemy,
  createGame,
  getAttackableTargets,
  getReachableTiles,
  movePlayer,
  type GameState,
  type TileType
} from '../index.ts';

function makeCustomState(overrides: Partial<GameState> = {}): GameState {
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
      },
      {
        id: 'drone-2',
        kind: 'drone',
        name: 'Drone #2',
        pos: { x: 0, y: 0 },
        hp: 2,
        maxHp: 2,
        moveRange: 1,
        attackDamage: 1
      }
    ],
    turn: 1,
    phase: 'player_turn',
    hasMoved: false,
    hasAttacked: false,
    intents: [],
    log: [{ type: 'turn_start', turn: 1 }],
    ...overrides
  };
}

describe('Slice 1.2 — Player Move & Pulse Strike', () => {
  it('initializes turn 1 player_turn state cleanly via createGame', () => {
    const state = createGame(42);
    expect(state.seed).toBe(42);
    expect(state.turn).toBe(1);
    expect(state.phase).toBe('player_turn');
    expect(state.hasMoved).toBe(false);
    expect(state.hasAttacked).toBe(false);
    expect(state.log).toEqual([{ type: 'turn_start', turn: 1 }]);
  });

  it('computes BFS reachable tiles respecting walls and occupied cells, and allows move then attack', () => {
    const tiles: TileType[][] = [
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'wall', 'wall', 'wall', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const state = makeCustomState({
      tiles,
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 0, y: 2 },
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const reachable = getReachableTiles(state);
    // (2,1) is Manhattan distance 2 from (2,3), but wall at (2,2) + (1,2) + (3,2) blocks BFS path <= 2!
    expect(reachable).not.toContainEqual({ x: 2, y: 1 });
    // Wall itself, self tile, and core tiles are not reachable
    expect(reachable).not.toContainEqual({ x: 2, y: 2 });
    expect(reachable).not.toContainEqual({ x: 2, y: 3 });
    expect(reachable).not.toContainEqual({ x: 1, y: 4 });
    // (0,3) is reachable in 2 steps: (2,3) -> (1,3) -> (0,3)
    expect(reachable).toContainEqual({ x: 0, y: 3 });

    const moveRes = movePlayer(state, { x: 0, y: 3 });
    expect(moveRes.ok).toBe(true);
    expect(moveRes.state.player.pos).toEqual({ x: 0, y: 3 });
    expect(moveRes.state.hasMoved).toBe(true);
    expect(state.player.pos).toEqual({ x: 2, y: 3 }); // original state immutable
    expect(getReachableTiles(moveRes.state)).toEqual([]);

    // Now adjacent to drone-1 at (0,2)
    expect(getAttackableTargets(moveRes.state).map((e) => e.id)).toEqual(['drone-1']);
    const atkRes = attackEnemy(moveRes.state, { x: 0, y: 2 });
    expect(atkRes.ok).toBe(true);
    expect(atkRes.state.hasAttacked).toBe(true);
    expect(atkRes.state.enemies[0]?.hp).toBe(1);
    expect(atkRes.state.phase).toBe('player_turn');
  });

  it('supports Attack-then-Move order within the same turn', () => {
    const state = makeCustomState();
    const atkRes = attackEnemy(state, { x: 2, y: 2 });
    expect(atkRes.ok).toBe(true);
    expect(atkRes.state.hasAttacked).toBe(true);
    expect(atkRes.state.hasMoved).toBe(false);

    const moveRes = movePlayer(atkRes.state, { x: 3, y: 3 });
    expect(moveRes.ok).toBe(true);
    expect(moveRes.state.player.pos).toEqual({ x: 3, y: 3 });
    expect(moveRes.state.hasMoved).toBe(true);
    expect(moveRes.state.hasAttacked).toBe(true);
  });

  it('rejects E2 illegal move targets (OOB, wall, self, occupied, blocked BFS path)', () => {
    const tiles: TileType[][] = [
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'wall', 'wall', 'wall', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const state = makeCustomState({
      tiles,
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 3, y: 3 },
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    expect(movePlayer(state, { x: -1, y: 3 })).toMatchObject({ ok: false, error: 'OUT_OF_BOUNDS' });
    expect(movePlayer(state, { x: 5, y: 3 })).toMatchObject({ ok: false, error: 'OUT_OF_BOUNDS' });
    expect(movePlayer(state, { x: 2, y: 2 })).toMatchObject({ ok: false, error: 'TILE_BLOCKED' });
    expect(movePlayer(state, { x: 2, y: 3 })).toMatchObject({ ok: false, error: 'TILE_BLOCKED' });
    expect(movePlayer(state, { x: 1, y: 4 })).toMatchObject({ ok: false, error: 'TILE_BLOCKED' });
    expect(movePlayer(state, { x: 3, y: 3 })).toMatchObject({ ok: false, error: 'TILE_BLOCKED' });
    // (2,1) is Manhattan distance 2, but blocked by wall row -> OUT_OF_RANGE
    const blockedPathRes = movePlayer(state, { x: 2, y: 1 });
    expect(blockedPathRes.ok).toBe(false);
    expect(blockedPathRes.error).toBe('OUT_OF_RANGE');
    expect(blockedPathRes.state).toBe(state);
  });

  it('rejects E3 duplicate move or duplicate attack in the same turn', () => {
    const state = makeCustomState();
    const moved = movePlayer(state, { x: 1, y: 3 });
    expect(moved.ok).toBe(true);
    const secondMove = movePlayer(moved.state, { x: 2, y: 3 });
    expect(secondMove.ok).toBe(false);
    expect(secondMove.error).toBe('ALREADY_MOVED');

    const attacked = attackEnemy(state, { x: 2, y: 2 });
    expect(attacked.ok).toBe(true);
    const secondAttack = attackEnemy(attacked.state, { x: 2, y: 2 });
    expect(secondAttack.ok).toBe(false);
    expect(secondAttack.error).toBe('ALREADY_ATTACKED');
  });

  it('rejects E4 illegal attack targets without consuming hasAttacked', () => {
    const state = makeCustomState({
      enemies: [
        {
          id: 'drone-diag',
          kind: 'drone',
          name: 'Drone Diag',
          pos: { x: 1, y: 2 }, // diagonal to (2,3)
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        },
        {
          id: 'drone-far',
          kind: 'drone',
          name: 'Drone Far',
          pos: { x: 2, y: 1 }, // distance 2 from (2,3)
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    // Empty floor
    const emptyRes = attackEnemy(state, { x: 2, y: 2 });
    expect(emptyRes).toMatchObject({ ok: false, error: 'INVALID_TARGET' });
    expect(emptyRes.state.hasAttacked).toBe(false);

    // Core Node
    const coreRes = attackEnemy(state, { x: 1, y: 4 });
    expect(coreRes).toMatchObject({ ok: false, error: 'INVALID_TARGET' });

    // Self
    const selfRes = attackEnemy(state, { x: 2, y: 3 });
    expect(selfRes).toMatchObject({ ok: false, error: 'INVALID_TARGET' });

    // Diagonal enemy
    const diagRes = attackEnemy(state, { x: 1, y: 2 });
    expect(diagRes).toMatchObject({ ok: false, error: 'OUT_OF_RANGE' });

    // Distant enemy
    const farRes = attackEnemy(state, { x: 2, y: 1 });
    expect(farRes).toMatchObject({ ok: false, error: 'OUT_OF_RANGE' });
    expect(farRes.state.hasAttacked).toBe(false);
  });

  it('triggers E5 immediate victory when killing the last living Drone and locks further actions', () => {
    const state = makeCustomState({
      enemies: [
        {
          id: 'drone-last',
          kind: 'drone',
          name: 'Last Drone',
          pos: { x: 2, y: 2 },
          hp: 1,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const killRes = attackEnemy(state, { x: 2, y: 2 });
    expect(killRes.ok).toBe(true);
    expect(killRes.state.enemies).toHaveLength(0);
    expect(killRes.state.phase).toBe('victory');
    expect(killRes.events.some((e) => e.type === 'game_over' && e.outcome === 'victory')).toBe(true);

    // Terminal lock
    const lockedMove = movePlayer(killRes.state, { x: 2, y: 2 });
    expect(lockedMove).toMatchObject({ ok: false, error: 'GAME_OVER' });
    expect(getReachableTiles(killRes.state)).toEqual([]);
    expect(getAttackableTargets(killRes.state)).toEqual([]);
  });
});
