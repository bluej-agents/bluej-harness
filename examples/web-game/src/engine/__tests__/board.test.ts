import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SEED,
  GRID_SIZE,
  createInitialBoard,
  createRng,
  isBoardConnected,
  parseSeed,
  type TileType
} from '../index.ts';

describe('Slice 1.1 — Deterministic RNG & Seed Parsing', () => {
  it('falls back to DEFAULT_SEED (42) for missing or invalid seed inputs', () => {
    expect(parseSeed(undefined)).toBe(DEFAULT_SEED);
    expect(parseSeed(null)).toBe(DEFAULT_SEED);
    expect(parseSeed('')).toBe(DEFAULT_SEED);
    expect(parseSeed('   ')).toBe(DEFAULT_SEED);
    expect(parseSeed('abc')).toBe(DEFAULT_SEED);
    expect(parseSeed('NaN')).toBe(DEFAULT_SEED);
  });

  it('normalizes valid numeric and string seeds to unsigned 32-bit integers', () => {
    expect(parseSeed('42')).toBe(42);
    expect(parseSeed('0')).toBe(0);
    expect(parseSeed('12345')).toBe(12345);
    expect(parseSeed(99.8)).toBe(99);
    expect(parseSeed('-7')).toBe((-7) >>> 0);
  });

  it('produces repeatable sequences for identical seeds and diverges for different seeds', () => {
    const rngA = createRng(42);
    const rngB = createRng(42);
    const rngC = createRng(43);

    const seqA = Array.from({ length: 8 }, () => rngA());
    const seqB = Array.from({ length: 8 }, () => rngB());
    const seqC = Array.from({ length: 8 }, () => rngC());

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    for (const value of seqA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('Slice 1.1 — Seeded 5x5 Initial Board Generation', () => {
  it('generates a deterministic 5x5 board with fixed core/player spine and seeded walls & drones', () => {
    const boardA = createInitialBoard(42);
    const boardB = createInitialBoard(42);

    expect(boardA).toEqual(boardB);
    expect(boardA.seed).toBe(42);
    expect(boardA.width).toBe(GRID_SIZE);
    expect(boardA.height).toBe(GRID_SIZE);
    expect(boardA.tiles).toHaveLength(GRID_SIZE);
    for (const row of boardA.tiles) {
      expect(row).toHaveLength(GRID_SIZE);
    }

    // 2 Core Nodes at (1,4) and (3,4)
    expect(boardA.cores).toHaveLength(2);
    expect(boardA.cores.map((c) => c.pos)).toEqual([
      { x: 1, y: 4 },
      { x: 3, y: 4 }
    ]);
    for (const core of boardA.cores) {
      expect(core.hp).toBe(2);
      expect(core.maxHp).toBe(2);
    }

    // Player Mech at (2,3)
    expect(boardA.player.pos).toEqual({ x: 2, y: 3 });
    expect(boardA.player.hp).toBe(4);
    expect(boardA.player.maxHp).toBe(4);
    expect(boardA.player.moveRange).toBe(2);
    expect(boardA.player.attackDamage).toBe(1);
    expect(boardA.tiles[3]?.[2]).toBe('floor');

    // 2 Basic Drones in top rows (y in [0, 1])
    expect(boardA.enemies).toHaveLength(2);
    expect(boardA.enemies.map((e) => e.id)).toEqual(['drone-1', 'drone-2']);
    for (const enemy of boardA.enemies) {
      expect(enemy.kind).toBe('drone');
      expect(enemy.hp).toBe(2);
      expect(enemy.maxHp).toBe(2);
      expect(enemy.moveRange).toBe(1);
      expect(enemy.attackDamage).toBe(1);
      expect(enemy.pos.y).toBeGreaterThanOrEqual(0);
      expect(enemy.pos.y).toBeLessThanOrEqual(1);
    }

    // Exactly 2 Firewall walls in y in [1..3]
    const wallCoords: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < GRID_SIZE; y += 1) {
      for (let x = 0; x < GRID_SIZE; x += 1) {
        if (boardA.tiles[y]?.[x] === 'wall') {
          wallCoords.push({ x, y });
        }
      }
    }
    expect(wallCoords).toHaveLength(2);
    for (const wall of wallCoords) {
      expect(wall.y).toBeGreaterThanOrEqual(1);
      expect(wall.y).toBeLessThanOrEqual(3);
      expect(wall).not.toEqual({ x: 2, y: 3 });
    }
  });

  it('detects disconnected wall layouts accurately', () => {
    const disconnected: TileType[][] = [
      ['floor', 'wall', 'floor', 'floor', 'floor'],
      ['wall', 'wall', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor'],
      ['floor', 'floor', 'floor', 'floor', 'floor']
    ];
    expect(isBoardConnected(disconnected)).toBe(false);
  });

  it('guarantees zero entity overlaps and full floor connectivity across 50 consecutive seeds', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const board = createInitialBoard(seed);
      expect(isBoardConnected(board.tiles)).toBe(true);

      const occupied = new Set<string>();
      const recordPos = (x: number, y: number) => {
        expect(board.tiles[y]?.[x]).toBe('floor');
        const key = `${x},${y}`;
        expect(occupied.has(key)).toBe(false);
        occupied.add(key);
      };

      recordPos(board.player.pos.x, board.player.pos.y);
      for (const core of board.cores) {
        recordPos(core.pos.x, core.pos.y);
      }
      for (const enemy of board.enemies) {
        recordPos(enemy.pos.x, enemy.pos.y);
      }
    }
  });
});
