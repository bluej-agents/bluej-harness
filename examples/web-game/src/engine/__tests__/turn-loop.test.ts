import { describe, expect, it } from 'vitest';
import {
  attackEnemy,
  createGame,
  endTurn,
  movePlayer,
  restartGame,
  type GameState,
  type TileType
} from '../index.ts';

function makeTurnState(overrides: Partial<GameState> = {}): GameState {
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
    enemies: [],
    turn: 1,
    phase: 'player_turn',
    hasMoved: true,
    hasAttacked: true,
    intents: [],
    log: [{ type: 'turn_start', turn: 1 }],
    ...overrides
  };
}

describe('Slice 1.3 — Enemy Turn Resolution, Win/Loss & Restart', () => {
  it('prioritizes adjacent Core Node over adjacent Player Mech without moving', () => {
    const state = makeTurnState({
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 1, y: 3 }, // adjacent to core-1 (1,4) AND player (2,3)
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const res = endTurn(state);
    expect(res.ok).toBe(true);
    expect(res.state.enemies[0]?.pos).toEqual({ x: 1, y: 3 }); // did not move
    expect(res.state.cores[0]?.hp).toBe(1); // core-1 damaged
    expect(res.state.player.hp).toBe(4); // player untouched
    expect(res.state.turn).toBe(2);
    expect(res.state.phase).toBe('player_turn');
    expect(res.state.hasMoved).toBe(false);
    expect(res.state.hasAttacked).toBe(false);
  });

  it('moves 1 BFS step toward nearest target and immediately attacks if now adjacent', () => {
    const state = makeTurnState({
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 2, y: 1 }, // distance 2 above player (2,3); steps to (2,2), then attacks player
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const res = endTurn(state);
    expect(res.ok).toBe(true);
    expect(res.state.enemies[0]?.pos).toEqual({ x: 2, y: 2 });
    expect(res.state.player.hp).toBe(3);
    expect(res.events.some((e) => e.type === 'enemy_move' && e.enemyId === 'drone-1')).toBe(true);
    expect(
      res.events.some(
        (e) => e.type === 'enemy_attack' && e.enemyId === 'drone-1' && e.targetId === 'vanguard'
      )
    ).toBe(true);
  });

  it('short-circuits E6 immediately on Core breach so remaining Drones do not act', () => {
    const state = makeTurnState({
      cores: [
        { id: 'core-1', pos: { x: 1, y: 4 }, hp: 1, maxHp: 2 },
        { id: 'core-2', pos: { x: 3, y: 4 }, hp: 0, maxHp: 2 }
      ],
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
        },
        {
          id: 'drone-2',
          kind: 'drone',
          name: 'Drone #2',
          pos: { x: 2, y: 2 }, // adjacent to player (2,3), should NOT act once drone-1 ends game
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const res = endTurn(state);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('defeat');
    expect(res.state.cores[0]?.hp).toBe(0);
    expect(res.state.player.hp).toBe(4); // drone-2 skipped!
    expect(res.events.some((e) => e.type === 'enemy_attack' && e.enemyId === 'drone-2')).toBe(
      false
    );
    expect(res.events.some((e) => e.type === 'game_over' && e.outcome === 'defeat')).toBe(true);

    // Terminal lock after defeat
    expect(endTurn(res.state)).toMatchObject({ ok: false, error: 'GAME_OVER' });
    expect(movePlayer(res.state, { x: 3, y: 3 })).toMatchObject({ ok: false, error: 'GAME_OVER' });
    expect(attackEnemy(res.state, { x: 2, y: 2 })).toMatchObject({ ok: false, error: 'GAME_OVER' });
  });

  it('short-circuits E6 immediately when Player Mech HP drops to 0', () => {
    const state = makeTurnState({
      player: {
        id: 'vanguard',
        name: 'Vanguard',
        pos: { x: 2, y: 3 },
        hp: 1,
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
          pos: { x: 1, y: 3 }, // adjacent to core-1, must be skipped
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const res = endTurn(state);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('defeat');
    expect(res.state.player.hp).toBe(0);
    expect(res.state.cores[0]?.hp).toBe(2); // drone-2 skipped!
  });

  it('handles E7 boxed-in Drones cleanly without overlapping or crashing', () => {
    const tiles: TileType[][] = [
      ['floor', 'wall', 'floor', 'floor', 'floor'],
      ['wall', 'wall', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    const state = makeTurnState({
      tiles,
      enemies: [
        {
          id: 'drone-1',
          kind: 'drone',
          name: 'Drone #1',
          pos: { x: 0, y: 0 }, // completely boxed in by walls at (1,0) and (0,1)
          hp: 2,
          maxHp: 2,
          moveRange: 1,
          attackDamage: 1
        }
      ]
    });

    const res = endTurn(state);
    expect(res.ok).toBe(true);
    expect(res.state.enemies[0]?.pos).toEqual({ x: 0, y: 0 });
    expect(res.state.turn).toBe(2);
    expect(res.state.phase).toBe('player_turn');
  });

  it('resolves deterministic seeded playthrough on seed=42 to defeat when idle, and restarts cleanly', () => {
    const initial = createGame(42);
    let current = initial;
    let safetyTurns = 0;

    while (current.phase === 'player_turn' && safetyTurns < 20) {
      const res = endTurn(current);
      expect(res.ok).toBe(true);
      current = res.state;
      safetyTurns += 1;
    }

    expect(current.phase).toBe('defeat');
    expect(safetyTurns).toBeLessThan(20);

    const restarted = restartGame(42);
    expect(restarted).toEqual(initial);
  });

  it('allows a player to win a full deterministic single-wave match on seed=42', () => {
    let state = createGame(42, { maxWaves: 1 });

    // Move toward drone-1 at (0,1), engage and eliminate both drones deterministically
    for (let step = 0; step < 15 && state.phase === 'player_turn'; step += 1) {
      // Attack if any enemy is adjacent
      const adjacent = state.enemies.find(
        (e) => Math.abs(e.pos.x - state.player.pos.x) + Math.abs(e.pos.y - state.player.pos.y) === 1
      );
      if (adjacent && !state.hasAttacked) {
        const atk = attackEnemy(state, adjacent.pos);
        expect(atk.ok).toBe(true);
        state = atk.state;
        if (state.phase === 'victory') break;
      }

      // Move closer to first living enemy if not already adjacent
      const target = state.enemies[0];
      if (target && !state.hasMoved) {
        const candidates = [
          { x: target.pos.x, y: target.pos.y + 1 },
          { x: target.pos.x, y: target.pos.y - 1 },
          { x: target.pos.x + 1, y: target.pos.y },
          { x: target.pos.x - 1, y: target.pos.y }
        ];
        let moved = false;
        for (const c of candidates) {
          const res = movePlayer(state, c);
          if (res.ok) {
            state = res.state;
            moved = true;
            break;
          }
        }
        if (!moved) {
          // Move 1 step toward target
          const dx = Math.sign(target.pos.x - state.player.pos.x);
          const dy = Math.sign(target.pos.y - state.player.pos.y);
          const fallbackSteps = [
            { x: state.player.pos.x + dx, y: state.player.pos.y },
            { x: state.player.pos.x, y: state.player.pos.y + dy }
          ];
          for (const f of fallbackSteps) {
            const res = movePlayer(state, f);
            if (res.ok) {
              state = res.state;
              break;
            }
          }
        }
      }

      // Attack again if move brought us adjacent
      const postMoveAdjacent = state.enemies.find(
        (e) => Math.abs(e.pos.x - state.player.pos.x) + Math.abs(e.pos.y - state.player.pos.y) === 1
      );
      if (postMoveAdjacent && !state.hasAttacked) {
        const atk = attackEnemy(state, postMoveAdjacent.pos);
        expect(atk.ok).toBe(true);
        state = atk.state;
        if (state.phase === 'victory') break;
      }

      if (state.phase === 'player_turn') {
        const ended = endTurn(state);
        expect(ended.ok).toBe(true);
        state = ended.state;
      }
    }

    expect(state.phase).toBe('victory');
    expect(state.enemies).toHaveLength(0);
    expect(state.player.hp).toBeGreaterThan(0);
    expect(state.cores.some((c) => c.hp > 0)).toBe(true);
  });
});
