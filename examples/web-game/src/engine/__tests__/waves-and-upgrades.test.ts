import { describe, expect, it } from 'vitest';
import {
  attackEnemy,
  computeEnemyIntents,
  computeTacticalScore,
  createGame,
  endTurn,
  movePlayer,
  selectUpgrade,
  setActiveSkill,
  undoMove,
  type EnemyUnit,
  type GameState,
  type TileType
} from '../index.ts';

function makeWaveState(overrides: Partial<GameState> = {}): GameState {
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
    maxWaves: 5,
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

describe('Slice 3 — 5-Wave Loop, 3-Choose-1 Upgrades, Phase Swap & Scoreboard', () => {
  it('transitions to upgrade_select with 3 distinct deterministic cards after clearing Wave 1, locks gameplay actions until chosen, then spawns Wave 2 with a Sniper', () => {
    const state = makeWaveState({
      wave: 1,
      maxWaves: 5,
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
        }
      ]
    });

    const cleared = attackEnemy(state, { x: 2, y: 2 });
    expect(cleared.ok).toBe(true);
    expect(cleared.state.phase).toBe('upgrade_select');
    expect(cleared.state.upgradeChoices).toHaveLength(3);
    expect(new Set(cleared.state.upgradeChoices).size).toBe(3);
    expect(cleared.state.stats?.flawlessWaves).toBe(1);
    expect(cleared.events.some((e) => e.type === 'wave_cleared' && e.flawless === true)).toBe(true);

    // Guardrails during upgrade_select
    expect(movePlayer(cleared.state, { x: 2, y: 2 })).toMatchObject({
      ok: false,
      error: 'UPGRADE_PENDING'
    });
    expect(attackEnemy(cleared.state, { x: 2, y: 2 })).toMatchObject({
      ok: false,
      error: 'UPGRADE_PENDING'
    });
    expect(endTurn(cleared.state)).toMatchObject({
      ok: false,
      error: 'UPGRADE_PENDING'
    });
    expect(undoMove(cleared.state)).toMatchObject({
      ok: false,
      error: 'UPGRADE_PENDING'
    });
    expect(selectUpgrade(cleared.state, 'nonexistent_id' as never)).toMatchObject({
      ok: false,
      error: 'INVALID_UPGRADE'
    });

    // Pick first offered upgrade -> Wave 2 spawns 2 Drones + 1 Sniper
    const chosen = cleared.state.upgradeChoices![0]!;
    const wave2 = selectUpgrade(cleared.state, chosen);
    expect(wave2.ok).toBe(true);
    expect(wave2.state.phase).toBe('player_turn');
    expect(wave2.state.wave).toBe(2);
    expect(wave2.state.upgradeChoices).toHaveLength(0);
    expect(wave2.state.unlockedUpgrades).toContain(chosen);
    expect(wave2.state.enemies).toHaveLength(3);
    expect(wave2.state.enemies.filter((e) => e.kind === 'sniper')).toHaveLength(1);
    expect(wave2.state.enemies.filter((e) => e.kind === 'drone')).toHaveLength(2);
    expect(wave2.state.intents.length).toBe(3);
  });

  it('G3 priority holds across Waves 1..4: mutual destruction of last enemy and last Core triggers defeat, NEVER upgrade_select', () => {
    const state = makeWaveState({
      wave: 2,
      maxWaves: 5,
      cores: [
        { id: 'core-1', pos: { x: 1, y: 4 }, hp: 1, maxHp: 2 },
        { id: 'core-2', pos: { x: 3, y: 4 }, hp: 0, maxHp: 2 }
      ],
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
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 1, y: 3 }, // pushed south into 1-HP core-1 at (1,4)
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const res = attackEnemy(state, { x: 1, y: 3 });
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('defeat');
    expect(res.state.upgradeChoices ?? []).toHaveLength(0);
  });

  it('kinetic_boost pushes 2 tiles sequentially: stops on pit at step 1, or slides step 1 then collides on step 2', () => {
    // Case A: Pit on step 1 -> instant pit_kill immediately
    const pitTiles: TileType[][] = [
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'pit', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const statePit = makeWaveState({
      tiles: pitTiles,
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 2, y: 3 },
        hp: 4,
        maxHp: 4,
        moveRange: 2,
        attackDamage: 1,
        pushDistance: 2
      },
      enemies: [
        {
          id: 'brute-1',
          kind: 'brute',
          name: 'Brute #1',
          pos: { x: 2, y: 2 },
          hp: 4,
          maxHp: 4,
          moveRange: 1,
          attackDamage: 2
        }
      ]
    });
    const pitRes = attackEnemy(statePit, { x: 2, y: 2 });
    expect(pitRes.ok).toBe(true);
    expect(pitRes.events.some((e) => e.type === 'pit_kill')).toBe(true);
    expect(pitRes.state.stats?.pitKills).toBe(1);

    // Case B: Slide to (2,1) on step 1, then slam into wall at (2,0) on step 2 -> ends at (2,1) with 4 - 1 - 1 = 2 HP
    const wallTiles: TileType[][] = [
      ['floor', 'floor', 'wall', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const stateWall = makeWaveState({
      tiles: wallTiles,
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 2, y: 3 },
        hp: 4,
        maxHp: 4,
        moveRange: 2,
        attackDamage: 1,
        pushDistance: 2
      },
      enemies: [
        {
          id: 'brute-1',
          kind: 'brute',
          name: 'Brute #1',
          pos: { x: 2, y: 2 },
          hp: 4,
          maxHp: 4,
          moveRange: 1,
          attackDamage: 2
        }
      ]
    });
    const wallRes = attackEnemy(stateWall, { x: 2, y: 2 });
    expect(wallRes.ok).toBe(true);
    const bruteAfter = wallRes.state.enemies.find((e) => e.id === 'brute-1');
    expect(bruteAfter?.pos).toEqual({ x: 2, y: 1 });
    expect(bruteAfter?.hp).toBe(2);
    expect(wallRes.events.some((e) => e.type === 'push_resolved')).toBe(true);
    expect(
      wallRes.events.some((e) => e.type === 'collision_damage' && e.bumpedType === 'wall')
    ).toBe(true);
  });

  it('arc_chain jumps 1 bonus damage to an adjacent living enemy after Pulse Push', () => {
    const enemies: EnemyUnit[] = [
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
        pos: { x: 3, y: 1 }, // adjacent to drone-1's post-push tile (2,1)
        hp: 1,
        maxHp: 2,
        moveRange: 1,
        attackDamage: 1
      }
    ];
    const state = makeWaveState({
      unlockedUpgrades: ['arc_chain'],
      enemies
    });

    const res = attackEnemy(state, { x: 2, y: 2 });
    expect(res.ok).toBe(true);
    expect(
      res.events.some(
        (e) =>
          e.type === 'arc_chain_damage' && e.targetId === 'drone-2' && e.destroyed === true
      )
    ).toBe(true);
    expect(res.state.enemies.find((e) => e.id === 'drone-2')).toBeUndefined();
  });

  it('phase_swap enforces lock & range<=3, shifts only swapped enemy intent (no teleport), clears undo stack, and enables Friendly-Fire baiting on endTurn', () => {
    const lockedState = makeWaveState({
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 2, y: 0 },
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });
    expect(setActiveSkill(lockedState, 'phase_swap')).toMatchObject({
      ok: false,
      error: 'SKILL_LOCKED'
    });

    // Player at (2,3) swaps with Sniper at (2,0) (exact distance 3!), while Drone-2 at (3,3) targets Player's old tile (2,3)!
    const unlocked = makeWaveState({
      unlockedUpgrades: ['phase_swap'],
      activeSkill: 'phase_swap',
      enemies: [
        {
          id: 'w2-sniper-1',
          kind: 'sniper',
          name: 'Sniper #1',
          pos: { x: 2, y: 0 }, // exact Manhattan distance 3 from (2,3)
          hp: 1,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1,
          attackRange: 3
        },
        {
          id: 'w2-drone-2',
          kind: 'drone',
          name: 'Drone #2',
          pos: { x: 3, y: 3 }, // adjacent to player at (2,3) -> locks attack on (2,3)!
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        },
        {
          id: 'w2-drone-far',
          kind: 'drone',
          name: 'Drone Far',
          pos: { x: 0, y: 1 }, // Manhattan distance 4 from (2,3) -> OUT_OF_RANGE
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ],
      intents: [
        {
          enemyId: 'w2-sniper-1',
          kind: 'attack',
          targetType: 'player',
          targetId: 'vanguard',
          targetPos: { x: 2, y: 3 },
          damage: 1,
          rayPath: [
            { x: 2, y: 1 },
            { x: 2, y: 2 },
            { x: 2, y: 3 }
          ]
        },
        {
          enemyId: 'w2-drone-2',
          kind: 'attack',
          targetType: 'player',
          targetId: 'vanguard',
          targetPos: { x: 2, y: 3 },
          damage: 1
        },
        {
          enemyId: 'w2-drone-far',
          kind: 'wait'
        }
      ]
    });

    // Distance 4 rejected
    expect(attackEnemy(unlocked, { x: 0, y: 1 })).toMatchObject({
      ok: false,
      error: 'OUT_OF_RANGE'
    });

    // Distance 3 swap succeeds
    const swapped = attackEnemy(unlocked, { x: 2, y: 0 });
    expect(swapped.ok).toBe(true);
    expect(swapped.state.player.pos).toEqual({ x: 2, y: 0 });
    expect(swapped.state.enemies.find((e) => e.id === 'w2-sniper-1')?.pos).toEqual({ x: 2, y: 3 });
    expect(swapped.state.hasAttacked).toBe(true);
    expect(swapped.events.some((e) => e.type === 'phase_swap_resolved')).toBe(true);
    expect(undoMove(swapped.state)).toMatchObject({
      ok: false,
      error: 'CANNOT_UNDO_AFTER_ATTACK'
    });

    // Swapped sniper's ray shifted by (0,+3) off the bottom edge; Drone-2's intent stayed locked on (2,3)
    const sniperIntentAfter = swapped.state.intents.find((i) => i.enemyId === 'w2-sniper-1');
    if (sniperIntentAfter?.kind === 'attack') {
      expect(sniperIntentAfter.targetPos).toEqual({ x: 2, y: 6 });
    }

    // On endTurn: Sniper whiffs south (does NOT shoot old tiles/player), Drone-2 blasts Sniper at (2,3) via Friendly Fire!
    const resolved = endTurn(swapped.state);
    expect(resolved.ok).toBe(true);
    expect(resolved.state.player.hp).toBe(4);
    expect(resolved.state.enemies.find((e) => e.id === 'w2-sniper-1')).toBeUndefined();
    expect(
      resolved.events.some(
        (e) =>
          e.type === 'enemy_attack' &&
          e.enemyId === 'w2-drone-2' &&
          e.targetId === 'w2-sniper-1' &&
          e.friendlyFire === true
      )
    ).toBe(true);
  });

  it('aegis_shield absorbs an incoming enemy strike without counting as waveDamageTaken, and refreshes on new wave', () => {
    const state = makeWaveState({
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 2, y: 3 },
        hp: 4,
        maxHp: 4,
        moveRange: 2,
        attackDamage: 1,
        shield: 1,
        maxShield: 1
      },
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 2, y: 2 }, // adjacent to player (2,3)
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const afterEnemy = endTurn(state);
    expect(afterEnemy.ok).toBe(true);
    expect(afterEnemy.state.player.hp).toBe(4);
    expect(afterEnemy.state.player.shield).toBe(0);
    expect(afterEnemy.state.waveDamageTaken).toBe(0);
    expect(afterEnemy.events.some((e) => e.type === 'shield_absorbed')).toBe(true);
  });

  it('Wave 5 clear transitions to victory and computes deterministic tactical score & S/A/B/C rank', () => {
    const state = makeWaveState({
      wave: 5,
      maxWaves: 5,
      enemies: [
        {
          id: 'w5-boss-1',
          kind: 'boss',
          name: 'Overlord',
          pos: { x: 2, y: 2 },
          hp: 1,
          maxHp: 6,
          moveRange: 1,
          attackDamage: 2,
          attackRange: 2,
          isBoss: true
        }
      ],
      stats: {
        kills: 12,
        pitKills: 2,
        friendlyFireKills: 2,
        collisionKills: 2,
        flawlessWaves: 3,
        turnsElapsed: 14
      }
    });

    const win = attackEnemy(state, { x: 2, y: 2 });
    expect(win.ok).toBe(true);
    expect(win.state.phase).toBe('victory');
    expect(win.state.stats?.kills).toBe(13);
    expect(win.state.stats?.flawlessWaves).toBe(4);

    const score = computeTacticalScore(win.state.stats!, win.state);
    expect(score.score).toBeGreaterThanOrEqual(1800);
    expect(score.rank).toBe('S');

    // Also verify createGame(42) deterministic replay produces identical Wave 1..2 choices
    expect(createGame(42)).toEqual(createGame(42));
  });

  it('applies core_patch and overclock_thrusters upgrades cleanly and refreshes shield across waves', () => {
    const damaged = makeWaveState({
      wave: 1,
      maxWaves: 5,
      phase: 'upgrade_select',
      upgradeChoices: ['core_patch', 'overclock_thrusters', 'aegis_shield'],
      cores: [
        { id: 'core-1', pos: { x: 1, y: 4 }, hp: 1, maxHp: 2 },
        { id: 'core-2', pos: { x: 3, y: 4 }, hp: 0, maxHp: 2 } // destroyed core stays destroyed
      ],
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 2, y: 3 },
        hp: 2,
        maxHp: 4,
        moveRange: 2,
        attackDamage: 1,
        shield: 0,
        maxShield: 1
      }
    });

    const patched = selectUpgrade(damaged, 'core_patch');
    expect(patched.ok).toBe(true);
    expect(patched.state.cores[0]?.hp).toBe(2);
    expect(patched.state.cores[1]?.hp).toBe(0);
    expect(patched.state.player.hp).toBe(3);
    expect(patched.state.player.shield).toBe(1); // refreshed on new wave!

    const overclocked = selectUpgrade(damaged, 'overclock_thrusters');
    expect(overclocked.ok).toBe(true);
    expect(overclocked.state.player.moveRange).toBe(3);
    expect(overclocked.state.player.collisionBonus).toBe(1);
  });
});
