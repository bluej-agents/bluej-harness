import { describe, expect, it } from 'vitest';
import { computeEnemyIntents, createGame, type GameState, type TileType } from '../../engine/index.ts';
import { getLockedStrikeTargets, renderIntentOverlay } from '../intent-overlay.ts';

function makeOverlayState(overrides: Partial<GameState> = {}): GameState {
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
    moveUndoStack: [],
    log: [{ type: 'turn_start', turn: 1 }],
    ...overrides
  };

  return {
    ...base,
    intents: overrides.intents ?? computeEnemyIntents(base)
  };
}

describe('Slice 2-B.3 — SVG Intent Overlay & Friendly-Fire Telegraphing', () => {
  it('renders advance path vectors for seed=42 initial intents', () => {
    const state = createGame(42);
    const svg = renderIntentOverlay(state, 'zh');

    expect(svg).toContain('data-testid="intent-overlay"');
    expect(svg).toContain('data-intent-enemy="drone-1"');
    expect(svg).toContain('data-intent-enemy="drone-2"');
    expect(svg).toContain('data-intent-kind="advance"');
  });

  it('renders attack laser beam and flags friendly-fire gold highlight when another Drone occupies targetPos', () => {
    const state = makeOverlayState({
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 4, y: 3 },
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
          pos: { x: 2, y: 3 }, // standing right in drone-1's locked crosshairs!
          hp: 1,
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
          targetPos: { x: 2, y: 3 },
          damage: 1
        }
      ]
    });

    const targets = getLockedStrikeTargets(state);
    expect(targets.get('2,3')).toEqual({ friendlyFire: true, enemyIds: ['drone-1'] });

    const zhSvg = renderIntentOverlay(state, 'zh');
    expect(zhSvg).toContain('data-intent-kind="attack"');
    expect(zhSvg).toContain('data-target="2-3"');
    expect(zhSvg).toContain('data-friendly-fire="true"');
    expect(zhSvg).toContain('借刀');

    const enSvg = renderIntentOverlay(state, 'en');
    expect(enSvg).toContain('BAIT');
  });

  it('renders move_attack waypoint + laser and handles OOB shifted attacks & terminal phases cleanly', () => {
    const state = makeOverlayState({
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 2, y: 1 },
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        },
        {
          id: 'drone-2',
          kind: 'drone',
          name: 'Drone #2',
          pos: { x: 0, y: 3 },
          hp: 1,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ],
      intents: [
        {
          enemyId: 'drone-1',
          kind: 'move_attack',
          moveTo: { x: 2, y: 2 },
          targetType: 'player',
          targetId: 'vanguard',
          targetPos: { x: 2, y: 3 },
          damage: 1
        },
        {
          enemyId: 'drone-2',
          kind: 'attack',
          targetType: 'player',
          targetId: 'vanguard',
          targetPos: { x: -1, y: 3 },
          damage: 1
        }
      ]
    });

    const targets = getLockedStrikeTargets(state);
    expect(targets.get('2,3')).toEqual({ friendlyFire: false, enemyIds: ['drone-1'] });
    expect(targets.has('-1,3')).toBe(false);

    const svg = renderIntentOverlay(state, 'en');
    expect(svg).toContain('data-intent-kind="move_attack"');
    expect(svg).toContain('data-oob="true"');

    // Terminal phase clears overlays
    const victorySvg = renderIntentOverlay({ ...state, phase: 'victory' }, 'en');
    expect(victorySvg).not.toContain('data-intent-enemy=');
  });

  it('truncates multi-tile Sniper rayPath at mid-ray friendly-fire interceptor and marks BAIT reticle there', () => {
    const state = makeOverlayState({
      enemies: [
        {
          id: 'w2-sniper-1',
          kind: 'sniper',
          name: 'Sniper #1',
          pos: { x: 1, y: 1 },
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1,
          attackRange: 3
        },
        {
          id: 'w2-drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 1, y: 2 }, // intercepts Sniper ray before core-1 at (1,4)!
          hp: 1,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ],
      intents: [
        {
          enemyId: 'w2-sniper-1',
          kind: 'attack',
          targetType: 'core',
          targetId: 'core-1',
          targetPos: { x: 1, y: 4 },
          damage: 1,
          rayPath: [
            { x: 1, y: 2 },
            { x: 1, y: 3 },
            { x: 1, y: 4 }
          ]
        }
      ]
    });

    const targets = getLockedStrikeTargets(state);
    expect(targets.get('1,2')).toEqual({ friendlyFire: true, enemyIds: ['w2-sniper-1'] });
    expect(targets.has('1,4')).toBe(false);

    const svg = renderIntentOverlay(state, 'en');
    expect(svg).toContain('data-target="1-2"');
    expect(svg).toContain('data-friendly-fire="true"');
    expect(svg).toContain('BAIT');
  });

  it('suppresses phantom strike lasers when move_attack moveTo is blocked by a wall or out of bounds', () => {
    const blockedTiles: TileType[][] = [
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'wall', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const state = makeOverlayState({
      tiles: blockedTiles,
      enemies: [
        {
          id: 'w2-sniper-1',
          kind: 'sniper',
          name: 'Sniper #1',
          pos: { x: 1, y: 1 },
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1,
          attackRange: 3
        }
      ],
      intents: [
        {
          enemyId: 'w2-sniper-1',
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

    expect(getLockedStrikeTargets(state).size).toBe(0);
    const svg = renderIntentOverlay(state, 'en');
    expect(svg).not.toContain('data-intent-enemy="w2-sniper-1"');
  });
});
