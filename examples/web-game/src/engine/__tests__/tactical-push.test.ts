import { describe, expect, it } from 'vitest';
import {
  attackEnemy,
  computeEnemyIntents,
  createGame,
  createInitialBoard,
  endTurn,
  getReachableTiles,
  isBoardConnected,
  movePlayer,
  type GameState,
  type TileType
} from '../index.ts';

function makeTacticalState(overrides: Partial<GameState> = {}): GameState {
  const emptyTiles: TileType[][] = [
    ['floor', 'floor', 'floor', 'floor', 'floor'],
    ['floor', 'floor', 'floor', 'floor', 'floor'],
    ['floor', 'floor', 'floor', 'floor', 'floor'],
    ['floor', 'floor', 'floor', 'floor', 'floor'],
    ['floor', 'floor', 'floor', 'floor', 'floor']
  ];

  const base: GameState = {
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
    enemies: [],
    intents: [],
    turn: 1,
    phase: 'player_turn',
    hasMoved: false,
    hasAttacked: false,
    log: [{ type: 'turn_start', turn: 1 }],
    ...overrides
  };

  return {
    ...base,
    intents: overrides.intents ?? computeEnemyIntents(base)
  };
}

describe('Slice 2-A — Data Pit Board Generation & Impassability (G4)', () => {
  it('deterministically generates exactly 1 Data Pit in y in [1..3], avoiding player start and keeping floor connectivity across 50 seeds', () => {
    const boardA = createInitialBoard(42);
    const boardB = createInitialBoard(42);
    expect(boardA).toEqual(boardB);

    for (let seed = 1; seed <= 50; seed += 1) {
      const board = createInitialBoard(seed);
      expect(isBoardConnected(board.tiles)).toBe(true);

      const pits: Array<{ x: number; y: number }> = [];
      for (let y = 0; y < board.height; y += 1) {
        for (let x = 0; x < board.width; x += 1) {
          if (board.tiles[y]?.[x] === 'pit') {
            pits.push({ x, y });
          }
        }
      }

      expect(pits).toHaveLength(1);
      const pit = pits[0]!;
      expect(pit.y).toBeGreaterThanOrEqual(1);
      expect(pit.y).toBeLessThanOrEqual(3);
      expect(pit).not.toEqual({ x: 2, y: 3 });
      expect(board.enemies.some((e) => e.pos.x === pit.x && e.pos.y === pit.y)).toBe(false);
    }
  });

  it('prevents Player and Drone movement from stepping onto Data Pit tiles', () => {
    const tiles: TileType[][] = [
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'pit', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const state = makeTacticalState({
      tiles,
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 2, y: 1 }, // directly above pit (2,2), must detour around it
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    expect(getReachableTiles(state)).not.toContainEqual({ x: 2, y: 2 });
    expect(movePlayer(state, { x: 2, y: 2 })).toMatchObject({ ok: false, error: 'TILE_BLOCKED' });

    const ended = endTurn(state);
    expect(ended.ok).toBe(true);
    expect(ended.state.enemies[0]?.pos).not.toEqual({ x: 2, y: 2 });
  });
});

describe('Slice 2-A — Telegraphed Enemy Intents', () => {
  it('computes deterministic intents (attack, move_attack, advance, wait) and attaches them to createGame', () => {
    const initial = createGame(42);
    expect(initial.intents).toHaveLength(initial.enemies.length);

    const tiles: TileType[][] = [
      ['floor', 'wall', 'floor', 'floor', 'floor'],
      ['wall', 'wall', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const state = makeTacticalState({
      tiles,
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 1, y: 3 }, // adjacent to core-1 (1,4) & player (2,3) -> prioritizes core-1
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        },
        {
          id: 'drone-2',
          kind: 'drone',
          name: 'Drone #2',
          pos: { x: 2, y: 1 }, // steps to (2,2) then attacks player (2,3)
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        },
        {
          id: 'drone-3',
          kind: 'drone',
          name: 'Drone #3',
          pos: { x: 4, y: 0 }, // far away -> advance only
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        },
        {
          id: 'drone-4',
          kind: 'drone',
          name: 'Drone #4',
          pos: { x: 0, y: 0 }, // boxed in by walls -> wait
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const intents = computeEnemyIntents(state);
    expect(intents).toEqual([
      {
        enemyId: 'drone-1',
        kind: 'attack',
        targetType: 'core',
        targetId: 'core-1',
        targetPos: { x: 1, y: 4 },
        damage: 1
      },
      {
        enemyId: 'drone-2',
        kind: 'move_attack',
        moveTo: { x: 2, y: 2 },
        targetType: 'player',
        targetId: 'vanguard',
        targetPos: { x: 2, y: 3 },
        damage: 1
      },
      {
        enemyId: 'drone-3',
        kind: 'advance',
        moveTo: { x: 4, y: 1 }
      },
      {
        enemyId: 'drone-4',
        kind: 'wait'
      }
    ]);
  });
});

describe('Slice 2-A — Pulse Push Knockback, Collision & Pit Instant-Kill', () => {
  it('slides enemy 1 tile onto empty floor without mutating original state', () => {
    const state = makeTacticalState({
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
      ]
    });

    const res = attackEnemy(state, { x: 2, y: 2 });
    expect(res.ok).toBe(true);
    expect(res.state.enemies[0]?.pos).toEqual({ x: 2, y: 1 });
    expect(res.state.enemies[0]?.hp).toBe(1);
    expect(state.enemies[0]?.pos).toEqual({ x: 2, y: 2 }); // original state immutable
    expect(res.events).toContainEqual({
      type: 'push_resolved',
      enemyId: 'drone-1',
      from: { x: 2, y: 2 },
      to: { x: 2, y: 1 }
    });
  });

  it('instantly kills an enemy pushed into a Data Pit and triggers immediate victory if last enemy', () => {
    const tiles: TileType[][] = [
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'pit', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const state = makeTacticalState({
      tiles,
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 2, y: 2 },
          hp: 3, // survives base 1 DMG, still instant-killed by pit!
          maxHp: 3,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const res = attackEnemy(state, { x: 2, y: 2 });
    expect(res.ok).toBe(true);
    expect(res.state.enemies).toHaveLength(0);
    expect(res.state.phase).toBe('victory');
    expect(res.events).toContainEqual({
      type: 'pit_kill',
      enemyId: 'drone-1',
      pitPos: { x: 2, y: 1 }
    });
  });

  it('deals +1 collision damage when pushed into a Firewall wall or board edge (G2)', () => {
    const tiles: TileType[][] = [
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'wall', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];

    // Wall crush kills a 2-HP drone in one Pulse Push (1 base + 1 wall collision)
    const wallState = makeTacticalState({
      tiles,
      enemies: [
        {
          id: 'drone-wall',
          kind: 'drone',
          name: 'Drone Wall',
          pos: { x: 2, y: 2 },
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });
    const wallRes = attackEnemy(wallState, { x: 2, y: 2 });
    expect(wallRes.ok).toBe(true);
    expect(wallRes.state.enemies).toHaveLength(0);
    expect(wallRes.state.phase).toBe('victory');
    expect(wallRes.events).toContainEqual({
      type: 'collision_damage',
      enemyId: 'drone-wall',
      enemyPos: { x: 2, y: 2 },
      bumpedType: 'wall',
      bumpedPos: { x: 2, y: 1 },
      damage: 1,
      enemyRemainingHp: 0,
      enemyDestroyed: true
    });

    // Edge crush (G2): player at (1,2) pushes drone at (0,2) west into OOB (-1,2)
    const edgeState = makeTacticalState({
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 1, y: 2 },
        hp: 4,
        maxHp: 4,
        moveRange: 2,
        attackDamage: 1
      },
      enemies: [
        {
          id: 'drone-edge',
          kind: 'drone',
          name: 'Drone Edge',
          pos: { x: 0, y: 2 },
          hp: 3,
          maxHp: 3,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });
    const edgeRes = attackEnemy(edgeState, { x: 0, y: 2 });
    expect(edgeRes.ok).toBe(true);
    expect(edgeRes.state.enemies[0]?.pos).toEqual({ x: 0, y: 2 });
    expect(edgeRes.state.enemies[0]?.hp).toBe(1); // 3 - 1 base - 1 edge collision
    expect(edgeRes.events).toContainEqual({
      type: 'collision_damage',
      enemyId: 'drone-edge',
      enemyPos: { x: 0, y: 2 },
      bumpedType: 'edge',
      bumpedPos: { x: -1, y: 2 },
      damage: 1,
      enemyRemainingHp: 1,
      enemyDestroyed: false
    });
  });

  it('deals +1 collision damage to both pushed Drone and obstructed Drone', () => {
    const state = makeTacticalState({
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
          pos: { x: 2, y: 1 },
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const res = attackEnemy(state, { x: 2, y: 2 });
    expect(res.ok).toBe(true);
    // drone-1 takes 1 base + 1 collision -> destroyed; drone-2 takes 1 collision -> 1 HP left at (2,1)
    expect(res.state.enemies.map((e) => ({ id: e.id, pos: e.pos, hp: e.hp }))).toEqual([
      { id: 'drone-2', pos: { x: 2, y: 1 }, hp: 1 }
    ]);
    expect(res.events).toContainEqual({
      type: 'collision_damage',
      enemyId: 'drone-1',
      enemyPos: { x: 2, y: 2 },
      bumpedType: 'enemy',
      bumpedId: 'drone-2',
      bumpedPos: { x: 2, y: 1 },
      damage: 1,
      enemyRemainingHp: 0,
      enemyDestroyed: true,
      bumpedRemainingHp: 1,
      bumpedDestroyed: false
    });
  });

  it('G1: short-circuits knockback when base damage alone kills a 1-HP enemy (behind unit untouched)', () => {
    const state = makeTacticalState({
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 2, y: 2 },
          hp: 1,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        },
        {
          id: 'drone-2',
          kind: 'drone',
          name: 'Drone #2',
          pos: { x: 2, y: 1 },
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const res = attackEnemy(state, { x: 2, y: 2 });
    expect(res.ok).toBe(true);
    expect(res.state.enemies).toHaveLength(1);
    expect(res.state.enemies[0]?.id).toBe('drone-2');
    expect(res.state.enemies[0]?.hp).toBe(2); // untouched!
    expect(res.events.some((e) => e.type === 'collision_damage' || e.type === 'push_resolved' || e.type === 'pit_kill')).toBe(false);
  });

  it('G3: prioritizes Defeat over Victory when pushing the last enemy destroys the last Core Node', () => {
    const state = makeTacticalState({
      cores: [
        { id: 'core-1', pos: { x: 1, y: 4 }, hp: 1, maxHp: 2 },
        { id: 'core-2', pos: { x: 3, y: 4 }, hp: 0, maxHp: 2 }
      ],
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 1, y: 2 }, // pushes drone at (1,3) south into core-1 at (1,4)
        hp: 4,
        maxHp: 4,
        moveRange: 2,
        attackDamage: 1
      },
      enemies: [
        {
          id: 'drone-last',
          kind: 'drone',
          name: 'Last Drone',
          pos: { x: 1, y: 3 },
          hp: 2, // takes 1 base + 1 collision -> 0 HP, while core-1 also drops 1 -> 0 HP
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const res = attackEnemy(state, { x: 1, y: 3 });
    expect(res.ok).toBe(true);
    expect(res.state.enemies).toHaveLength(0);
    expect(res.state.cores[0]?.hp).toBe(0);
    expect(res.state.phase).toBe('defeat');
    expect(res.events).toContainEqual({
      type: 'game_over',
      outcome: 'defeat',
      reason: 'All Core Nodes destroyed.'
    });
  });
});
