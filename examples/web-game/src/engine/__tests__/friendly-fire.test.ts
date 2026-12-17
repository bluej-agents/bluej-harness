import { describe, expect, it } from 'vitest';
import {
  attackEnemy,
  computeEnemyIntents,
  endTurn,
  movePlayer,
  type GameState,
  type TileType
} from '../index.ts';

function makeBaitState(overrides: Partial<GameState> = {}): GameState {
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

describe('Slice 2-B.1 — Locked Intents & Friendly-Fire Bait', () => {
  it('keeps locked attack intent when player dodges away and emits enemy_attack_miss on empty tile', () => {
    const state = makeBaitState({
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 2, y: 2 }, // adjacent to player (2,3) -> locks attack on (2,3)
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    expect(state.intents).toEqual([
      {
        enemyId: 'drone-1',
        kind: 'attack',
        targetType: 'player',
        targetId: 'vanguard',
        targetPos: { x: 2, y: 3 },
        damage: 1
      }
    ]);

    // Player dodges from (2,3) to (4,3)
    const moved = movePlayer(state, { x: 4, y: 3 });
    expect(moved.ok).toBe(true);
    // Locked intent MUST remain aimed at (2,3)
    expect(moved.state.intents).toEqual(state.intents);

    const ended = endTurn(moved.state);
    expect(ended.ok).toBe(true);
    expect(ended.state.player.hp).toBe(4); // Dodged!
    expect(ended.events).toContainEqual({
      type: 'enemy_attack_miss',
      enemyId: 'drone-1',
      targetPos: { x: 2, y: 3 }
    });
  });

  it('resolves Friendly-Fire Bait when pushing Drone #2 onto Drone #1 locked attack tile and enforces FF1 skip', () => {
    const state = makeBaitState({
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 2, y: 2 },
        hp: 4,
        maxHp: 4,
        moveRange: 4, // allows flanking around drone-2 via (2,3)->(3,3)->(4,3)->(4,2)
        attackDamage: 1
      },
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 2, y: 1 }, // locks attack south on player (2,2)
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        },
        {
          id: 'drone-2',
          kind: 'drone',
          name: 'Drone #2',
          pos: { x: 3, y: 2 }, // adjacent to player (2,2) -> locks attack on (2,2); shifted east/west -> would threaten if alive
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ],
      intents: [
        {
          enemyId: 'drone-1',
          kind: 'attack',
          targetType: 'player',
          targetId: 'vanguard',
          targetPos: { x: 2, y: 2 },
          damage: 1
        },
        {
          enemyId: 'drone-2',
          kind: 'attack',
          targetType: 'core',
          targetId: 'core-2',
          targetPos: { x: 3, y: 4 }, // synthetic locked attack to prove FF1 skips dead drone-2
          damage: 1
        }
      ]
    });

    // Vanguard moves (2,2) -> (4,2) around drone-2
    const moved = movePlayer(state, { x: 4, y: 2 });
    expect(moved.ok).toBe(true);

    // Vanguard at (4,2) Pulse Pushes drone-2 at (3,2) west onto (2,2) (drone-2 drops to 1 HP)
    const pushed = attackEnemy(moved.state, { x: 3, y: 2 });
    expect(pushed.ok).toBe(true);
    const drone2AfterPush = pushed.state.enemies.find((e) => e.id === 'drone-2');
    expect(drone2AfterPush?.pos).toEqual({ x: 2, y: 2 });
    expect(drone2AfterPush?.hp).toBe(1);

    // Drone #1 intent MUST still target (2,2)
    expect(pushed.state.intents.find((i) => i.enemyId === 'drone-1')).toMatchObject({
      kind: 'attack',
      targetPos: { x: 2, y: 2 }
    });

    // End turn: Drone #1 fires at (2,2) -> kills Drone #2 via Friendly Fire!
    // FF1: Dead Drone #2 must NOT execute its attack!
    const ended = endTurn(pushed.state);
    expect(ended.ok).toBe(true);
    expect(ended.state.enemies.map((e) => e.id)).toEqual(['drone-1']);
    expect(ended.state.cores[0]?.hp).toBe(2);
    expect(ended.state.cores[1]?.hp).toBe(2);
    expect(ended.state.player.hp).toBe(4);
    expect(ended.events).toContainEqual({
      type: 'enemy_attack',
      enemyId: 'drone-1',
      targetType: 'enemy',
      targetId: 'drone-2',
      targetPos: { x: 2, y: 2 },
      damage: 1,
      remainingHp: 0,
      destroyed: true,
      friendlyFire: true
    });
    expect(ended.events.some((e) => e.type === 'enemy_attack' && e.enemyId === 'drone-2')).toBe(
      false
    );
  });

  it('shifts a pushed enemy locked attack vector by push delta to save a Core and hit another Drone', () => {
    const state = makeBaitState({
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 0, y: 3 },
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
          pos: { x: 1, y: 3 }, // locks attack south on core-1 (1,4)
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        },
        {
          id: 'drone-2',
          kind: 'drone',
          name: 'Drone #2',
          pos: { x: 2, y: 4 }, // standing east of core-1
          hp: 1,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    // Vanguard at (0,3) pushes drone-1 east (1,3) -> (2,3); drone-1 locked target shifts (1,4) -> (2,4)!
    const pushed = attackEnemy(state, { x: 1, y: 3 });
    expect(pushed.ok).toBe(true);
    expect(pushed.state.intents.find((i) => i.enemyId === 'drone-1')).toMatchObject({
      kind: 'attack',
      targetPos: { x: 2, y: 4 }
    });

    const ended = endTurn(pushed.state);
    expect(ended.ok).toBe(true);
    expect(ended.state.cores[0]?.hp).toBe(2); // Core-1 saved!
    expect(ended.state.enemies.map((e) => e.id)).toEqual(['drone-1']); // Drone-2 killed by drone-1!
    expect(ended.events).toContainEqual({
      type: 'enemy_attack',
      enemyId: 'drone-1',
      targetType: 'enemy',
      targetId: 'drone-2',
      targetPos: { x: 2, y: 4 },
      damage: 1,
      remainingHp: 0,
      destroyed: true,
      friendlyFire: true
    });
  });

  it('handles push-shifted locked attack going out of bounds cleanly as a miss', () => {
    const state = makeBaitState({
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
          pos: { x: 1, y: 3 },
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ],
      intents: [
        {
          enemyId: 'drone-1',
          kind: 'attack',
          targetType: 'player',
          targetId: 'vanguard',
          targetPos: { x: 0, y: 3 },
          damage: 1
        }
      ]
    });

    // Vanguard at (2,3) pushes drone-1 west (1,3) -> (0,3) -> locked target shifts (0,3) -> (-1,3) OOB!
    const pushed = attackEnemy(state, { x: 1, y: 3 });
    expect(pushed.ok).toBe(true);
    expect(pushed.state.intents.find((i) => i.enemyId === 'drone-1')).toMatchObject({
      kind: 'attack',
      targetPos: { x: -1, y: 3 }
    });

    const ended = endTurn(pushed.state);
    expect(ended.ok).toBe(true);
    expect(ended.state.player.hp).toBe(4);
    expect(ended.events).toContainEqual({
      type: 'enemy_attack_miss',
      enemyId: 'drone-1',
      targetPos: { x: -1, y: 3 }
    });
  });

  it('supports locked move_attack friendly-fire bait and body-block disruption', () => {
    // Subcase A: move_attack hits baited Drone #2 on locked targetPos (2,3)
    const baitState = makeBaitState({
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 2, y: 3 },
        hp: 4,
        maxHp: 4,
        moveRange: 4,
        attackDamage: 1
      },
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 2, y: 1 }, // move_attack: moveTo (2,2), targetPos (2,3)
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        },
        {
          id: 'drone-2',
          kind: 'drone',
          name: 'Drone #2',
          pos: { x: 3, y: 3 },
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    expect(baitState.intents.find((i) => i.enemyId === 'drone-1')).toMatchObject({
      kind: 'move_attack',
      moveTo: { x: 2, y: 2 },
      targetPos: { x: 2, y: 3 }
    });

    const moved = movePlayer(baitState, { x: 4, y: 3 });
    const pushed = attackEnemy(moved.state, { x: 3, y: 3 });
    const ended = endTurn(pushed.state);
    expect(ended.ok).toBe(true);
    expect(ended.state.enemies.map((e) => e.id)).toEqual(['drone-1']);
    expect(ended.state.enemies[0]?.pos).toEqual({ x: 2, y: 2 });
    expect(ended.events).toContainEqual({
      type: 'enemy_attack',
      enemyId: 'drone-1',
      targetType: 'enemy',
      targetId: 'drone-2',
      targetPos: { x: 2, y: 3 },
      damage: 1,
      remainingHp: 0,
      destroyed: true,
      friendlyFire: true
    });

    // Subcase B: Player body-blocks moveTo (2,2) -> Drone #1 stays at (2,1) and cannot reach (2,3)
    const blockedMove = movePlayer(baitState, { x: 2, y: 2 });
    expect(blockedMove.ok).toBe(true);
    const blockedEnd = endTurn(blockedMove.state);
    expect(blockedEnd.ok).toBe(true);
    expect(blockedEnd.state.enemies.find((e) => e.id === 'drone-1')?.pos).toEqual({ x: 2, y: 1 });
    expect(
      blockedEnd.events.some((e) => e.type === 'enemy_attack' && e.enemyId === 'drone-1')
    ).toBe(false);
  });
});
