import { GRID_SIZE, type CoreNode, type EnemyKind, type EnemyUnit, type GridPos, type PlayerUnit, type TileType } from './types.ts';
import { posEquals } from './board.ts';
import { createRng } from './rng.ts';

const WAVE_COMPOSITIONS: Readonly<Record<number, readonly EnemyKind[]>> = {
  1: ['drone', 'drone'],
  2: ['drone', 'drone', 'sniper'],
  3: ['drone', 'sniper', 'brute'],
  4: ['drone', 'sniper', 'sniper', 'brute'],
  5: ['boss', 'drone', 'sniper']
};

export function createEnemyByKind(
  kind: EnemyKind,
  wave: number,
  indexInKind: number,
  pos: GridPos
): EnemyUnit {
  const prefix = wave === 1 && kind === 'drone' ? '' : `w${wave}-`;
  if (kind === 'sniper') {
    return {
      id: `${prefix}sniper-${indexInKind}`,
      kind: 'sniper',
      name: `Sniper #${indexInKind}`,
      pos,
      hp: 2,
      maxHp: 2,
      moveRange: 1,
      attackDamage: 1,
      attackRange: 3
    };
  }
  if (kind === 'brute') {
    return {
      id: `${prefix}brute-${indexInKind}`,
      kind: 'brute',
      name: `Brute #${indexInKind}`,
      pos,
      hp: 4,
      maxHp: 4,
      moveRange: 1,
      attackDamage: 2,
      attackRange: 1
    };
  }
  if (kind === 'boss') {
    return {
      id: `${prefix}boss-${indexInKind}`,
      kind: 'boss',
      name: 'Overlord',
      pos,
      hp: 6,
      maxHp: 6,
      moveRange: 1,
      attackDamage: 2,
      attackRange: 2,
      isBoss: true
    };
  }
  return {
    id: `${prefix}drone-${indexInKind}`,
    kind: 'drone',
    name: `Drone #${indexInKind}`,
    pos,
    hp: 2,
    maxHp: 2,
    moveRange: 1,
    attackDamage: 1,
    attackRange: 1
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export function spawnEnemiesForWave(params: {
  readonly seed: number;
  readonly wave: number;
  readonly tiles: readonly (readonly TileType[])[];
  readonly player: PlayerUnit;
  readonly cores: readonly CoreNode[];
}): EnemyUnit[] {
  const { seed, wave, tiles, player, cores } = params;
  const composition = WAVE_COMPOSITIONS[wave] ?? WAVE_COMPOSITIONS[5]!;
  const rng = createRng(seed + wave * 9973);

  const isOccupied = (pos: GridPos, placed: readonly EnemyUnit[]): boolean => {
    if (player.hp > 0 && posEquals(player.pos, pos)) return true;
    if (cores.some((c) => c.hp > 0 && posEquals(c.pos, pos))) return true;
    if (placed.some((e) => posEquals(e.pos, pos))) return true;
    return false;
  };

  // Prefer rows y in [0..1], fallback to y = 2, then any remaining floor tile
  const collectTier = (rows: readonly number[]): GridPos[] => {
    const slots: GridPos[] = [];
    for (const y of rows) {
      for (let x = 0; x < GRID_SIZE; x += 1) {
        if (tiles[y]?.[x] === 'floor') {
          slots.push({ x, y });
        }
      }
    }
    return shuffleWithRng(slots, rng);
  };

  const orderedCandidates = [
    ...collectTier([0, 1]),
    ...collectTier([2]),
    ...collectTier([3, 4])
  ];

  const enemies: EnemyUnit[] = [];
  const kindCounters: Record<EnemyKind, number> = {
    drone: 0,
    sniper: 0,
    brute: 0,
    boss: 0
  };

  for (const kind of composition) {
    const slot = orderedCandidates.find((pos) => !isOccupied(pos, enemies));
    if (!slot) break;
    kindCounters[kind] += 1;
    enemies.push(createEnemyByKind(kind, wave, kindCounters[kind], slot));
  }

  return enemies;
}
