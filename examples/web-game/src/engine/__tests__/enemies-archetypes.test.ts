import { describe, expect, it } from 'vitest';
import {
  attackEnemy,
  computeEnemyIntents,
  createGame,
  endTurn,
  type EnemyUnit,
  type GameState,
  type TileType
} from '../index.ts';

function makeArena(overrides: Partial<GameState> = {}): GameState {
  const tiles: TileType[][] = [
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
    tiles,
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
      attackDamage: 1,
      shield: 0,
      maxShield: 0,
      pushDistance: 1,
      collisionBonus: 0
    },
    enemies: [],
    turn: 1,
    wave: 1,
    maxWaves: 1,
    phase: 'player_turn',
    hasMoved: false,
    hasAttacked: false,
    activeSkill: 'pulse_push',
    unlockedUpgrades: [],
    upgradeChoices: [],
    waveDamageTaken: 0,
    intents: [],
    moveUndoStack: [],
    stats: {
      kills: 0,
      pitKills: 0,
      friendlyFireKills: 0,
      collisionKills: 0,
      flawlessWaves: 0,
      turnsElapsed: 0
    },
    log: [{ type: 'turn_start', turn: 1 }],
    ...overrides
  };

  return {
    ...base,
    intents: overrides.intents ?? computeEnemyIntents(base)
  };
}

describe('Slice 3 — Enemy Archetypes (Sniper, Brute, Wave 5 Boss)', () => {
  it('Sniper locks a 1..3 tile orthogonal laser ray and hits a friendly-fire interceptor placed mid-ray', () => {
    const sniper: EnemyUnit = {
      id: 'w2-sniper-1',
      kind: 'sniper',
      name: 'Sniper #1',
      pos: { x: 1, y: 1 }, // distance 3 directly north of core-1 (1,4)
      hp: 2,
      maxHp: 2,
      moveRange: 1,
      attackDamage: 1,
      attackRange: 3
    };
    const drone: EnemyUnit = {
      id: 'w2-drone-1',
      kind: 'drone',
      name: 'Drone #1',
      pos: { x: 2, y: 2 },
      hp: 2,
      maxHp: 2,
      moveRange: 1,
      attackDamage: 1
    };

    const state = makeArena({
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 3, y: 2 },
        hp: 4,
        maxHp: 4,
        moveRange: 2,
        attackDamage: 1
      },
      enemies: [sniper, drone]
    });

    const sniperIntent = state.intents.find((i) => i.enemyId === sniper.id);
    expect(sniperIntent?.kind).toBe('attack');
    if (sniperIntent?.kind === 'attack') {
      expect(sniperIntent.targetId).toBe('core-1');
      expect(sniperIntent.targetPos).toEqual({ x: 1, y: 4 });
      expect(sniperIntent.rayPath).toEqual([
        { x: 1, y: 2 },
        { x: 1, y: 3 },
        { x: 1, y: 4 }
      ]);
    }

    // Player at (3,2) pushes Drone at (2,2) left into (1,2) — directly intercepting Sniper's ray!
    const pushed = attackEnemy(state, { x: 2, y: 2 });
    expect(pushed.ok).toBe(true);
    expect(pushed.state.enemies.find((e) => e.id === drone.id)?.pos).toEqual({ x: 1, y: 2 });

    // On endTurn, Sniper fires along its locked ray and kills the intercepting Drone (1 HP left) via friendly fire, saving Core 1!
    const resolved = endTurn(pushed.state);
    expect(resolved.ok).toBe(true);
    expect(resolved.state.cores[0]?.hp).toBe(2); // Core 1 untouched!
    expect(resolved.state.enemies.find((e) => e.id === drone.id)).toBeUndefined();
    expect(
      resolved.events.some(
        (e) =>
          e.type === 'enemy_attack' &&
          e.enemyId === sniper.id &&
          e.targetId === drone.id &&
          e.friendlyFire === true &&
          e.destroyed === true
      )
    ).toBe(true);
    expect(resolved.state.stats?.friendlyFireKills).toBe(1);
  });

  it('Sniper laser ray is blocked by Firewall walls and cannot shoot through them', () => {
    const tiles: TileType[][] = [
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'wall', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const sniper: EnemyUnit = {
      id: 'w2-sniper-1',
      kind: 'sniper',
      name: 'Sniper #1',
      pos: { x: 1, y: 1 }, // wall at (1,2) blocks direct LOS to core-1 (1,4)
      hp: 2,
      maxHp: 2,
      moveRange: 1,
      attackDamage: 1,
      attackRange: 3
    };

    const state = makeArena({ tiles, enemies: [sniper] });
    const intent = state.intents.find((i) => i.enemyId === sniper.id);
    // Wall at (1,2) blocks direct shot; Sniper sidesteps to (2,1) for clear LOS on vanguard at (2,3)
    expect(intent).toMatchObject({
      enemyId: sniper.id,
      kind: 'move_attack',
      moveTo: { x: 2, y: 1 },
      targetId: 'vanguard',
      targetPos: { x: 2, y: 3 }
    });
  });

  it('blocked Sniper move_attack does not fire its locked rayPath from an unreached moveTo tile, and ray stops at walls on endTurn', () => {
    const tiles: TileType[][] = [
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'wall', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const sniper: EnemyUnit = {
      id: 'w2-sniper-1',
      kind: 'sniper',
      name: 'Sniper #1',
      pos: { x: 1, y: 1 },
      hp: 2,
      maxHp: 2,
      moveRange: 1,
      attackDamage: 1,
      attackRange: 3
    };
    const state = makeArena({
      tiles,
      enemies: [sniper],
      intents: [
        {
          enemyId: sniper.id,
          kind: 'move_attack',
          moveTo: { x: 2, y: 1 }, // blocked by wall!
          targetType: 'player',
          targetId: 'vanguard',
          targetPos: { x: 2, y: 3 },
          damage: 1,
          rayPath: [
            { x: 2, y: 2 },
            { x: 2, y: 3 }
          ]
        }
      ]
    });

    const resolved = endTurn(state);
    expect(resolved.ok).toBe(true);
    expect(resolved.state.player.hp).toBe(4); // Must NOT take phantom hit from unreached moveTo!
    expect(resolved.state.enemies[0]?.pos).toEqual({ x: 1, y: 1 });
    expect(resolved.events.some((e) => e.type === 'enemy_attack')).toBe(false);

    // Also verify resolveRayStrike stops at wall during endTurn
    const rayWallState = makeArena({
      tiles,
      enemies: [
        {
          ...sniper,
          pos: { x: 2, y: 0 }
        }
      ],
      intents: [
        {
          enemyId: sniper.id,
          kind: 'attack',
          targetType: 'player',
          targetId: 'vanguard',
          targetPos: { x: 2, y: 3 },
          damage: 1,
          rayPath: [
            { x: 2, y: 1 }, // wall here!
            { x: 2, y: 2 },
            { x: 2, y: 3 }
          ]
        }
      ]
    });
    const wallShot = endTurn(rayWallState);
    expect(wallShot.ok).toBe(true);
    expect(wallShot.state.player.hp).toBe(4);
    expect(wallShot.events.some((e) => e.type === 'enemy_attack_miss')).toBe(true);
  });

  it('Brute has 4 HP and deals 2 damage capable of destroying a 2-HP Core in a single slam', () => {
    const brute: EnemyUnit = {
      id: 'w3-brute-1',
      kind: 'brute',
      name: 'Brute #1',
      pos: { x: 1, y: 3 }, // adjacent to core-1 (1,4)
      hp: 4,
      maxHp: 4,
      moveRange: 1,
      attackDamage: 2
    };
    const state = makeArena({ enemies: [brute] });
    const res = endTurn(state);
    expect(res.ok).toBe(true);
    expect(res.state.cores[0]?.hp).toBe(0);
    expect(res.events.some((e) => e.type === 'enemy_attack' && e.damage === 2 && e.destroyed)).toBe(
      true
    );
  });

  it('Wave 5 Boss has Pit Guard: pushing Boss toward a Data Pit deals +2 overload damage instead of instant kill', () => {
    const tiles: TileType[][] = [
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'pit', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const boss: EnemyUnit = {
      id: 'w5-boss-1',
      kind: 'boss',
      name: 'Overlord',
      pos: { x: 2, y: 2 },
      hp: 6,
      maxHp: 6,
      moveRange: 1,
      attackDamage: 2,
      attackRange: 2,
      isBoss: true
    };
    const state = makeArena({
      tiles,
      wave: 5,
      maxWaves: 5,
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 2, y: 3 },
        hp: 4,
        maxHp: 4,
        moveRange: 2,
        attackDamage: 1
      },
      enemies: [boss]
    });

    // Push Boss north toward pit at (2,1): 1 base DMG + 2 Pit Guard overload = 3 total DMG, Boss stays at (2,2) with 3 HP!
    const res = attackEnemy(state, { x: 2, y: 2 });
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('player_turn');
    const survivingBoss = res.state.enemies.find((e) => e.id === boss.id);
    expect(survivingBoss?.pos).toEqual({ x: 2, y: 2 });
    expect(survivingBoss?.hp).toBe(3);
    expect(res.events.some((e) => e.type === 'pit_kill')).toBe(false);
    expect(
      res.events.some(
        (e) =>
          e.type === 'collision_damage' &&
          e.enemyId === boss.id &&
          e.bumpedType === 'pit_guard' &&
          e.damage === 2
      )
    ).toBe(true);
  });

  it('lethal Boss Pit Guard overload transitions Wave 5 to victory cleanly', () => {
    const tiles: TileType[][] = [
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'pit', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const boss: EnemyUnit = {
      id: 'w5-boss-1',
      kind: 'boss',
      name: 'Overlord',
      pos: { x: 2, y: 2 },
      hp: 3, // 1 base + 2 pit_guard = 3 -> lethal!
      maxHp: 6,
      moveRange: 1,
      attackDamage: 2,
      attackRange: 2,
      isBoss: true
    };
    const state = makeArena({
      tiles,
      wave: 5,
      maxWaves: 5,
      enemies: [boss]
    });
    const res = attackEnemy(state, { x: 2, y: 2 });
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('victory');
    expect(res.state.enemies).toHaveLength(0);
    expect(res.state.stats?.collisionKills).toBe(1);
  });

  it('default createGame(42) starts a 5-wave Roguelike run preserving Wave 1 2-Drone layout', () => {
    const game = createGame(42);
    expect(game.wave).toBe(1);
    expect(game.maxWaves).toBe(5);
    expect(game.enemies).toHaveLength(2);
    expect(game.enemies.every((e) => e.kind === 'drone')).toBe(true);
  });
});
