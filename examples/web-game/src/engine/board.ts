import { createRng, parseSeed } from './rng.ts';
import {
  DEFAULT_SEED,
  GRID_SIZE,
  type BoardState,
  type CoreNode,
  type EnemyUnit,
  type GridPos,
  type PlayerUnit,
  type TileType
} from './types.ts';

/**
 * Deterministic tie-breaking orthogonal direction order:
 * up (y-1) -> down (y+1) -> left (x-1) -> right (x+1).
 */
export const ORTHOGONAL_DIRS: readonly GridPos[] = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 }
];

export function isInBounds(pos: GridPos): boolean {
  return (
    Number.isInteger(pos.x) &&
    Number.isInteger(pos.y) &&
    pos.x >= 0 &&
    pos.x < GRID_SIZE &&
    pos.y >= 0 &&
    pos.y < GRID_SIZE
  );
}

export function posEquals(a: GridPos, b: GridPos): boolean {
  return a.x === b.x && a.y === b.y;
}

export function posKey(pos: GridPos): string {
  return `${pos.x},${pos.y}`;
}

export function manhattanDistance(a: GridPos, b: GridPos): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function isBoardConnected(tiles: readonly (readonly TileType[])[]): boolean {
  let start: GridPos | null = null;
  let floorCount = 0;

  for (let y = 0; y < tiles.length; y += 1) {
    const row = tiles[y];
    if (!row) continue;
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === 'floor') {
        floorCount += 1;
        if (!start) {
          start = { x, y };
        }
      }
    }
  }

  if (!start) {
    return false;
  }

  const visited = new Set<string>([posKey(start)]);
  const queue: GridPos[] = [start];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;

    for (const dir of ORTHOGONAL_DIRS) {
      const next: GridPos = { x: current.x + dir.x, y: current.y + dir.y };
      if (!isInBounds(next)) continue;
      if (tiles[next.y]?.[next.x] !== 'floor') continue;
      const key = posKey(next);
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push(next);
    }
  }

  return visited.size === floorCount;
}

function createEmptyGrid(): TileType[][] {
  return Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => 'floor' as TileType)
  );
}

function shuffleDeterministic<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export function createInitialBoard(rawSeed: number = DEFAULT_SEED): BoardState {
  const seed = parseSeed(rawSeed);
  const rng = createRng(seed);
  const tiles = createEmptyGrid();

  const playerStart: GridPos = { x: 2, y: 3 };
  const cores: CoreNode[] = [
    { id: 'core-1', pos: { x: 1, y: 4 }, hp: 2, maxHp: 2 },
    { id: 'core-2', pos: { x: 3, y: 4 }, hp: 2, maxHp: 2 }
  ];

  // Candidate Firewall wall slots in middle rows (y in [1..3]), excluding player start.
  const wallCandidates: GridPos[] = [];
  for (let y = 1; y <= 3; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const pos = { x, y };
      if (!posEquals(pos, playerStart)) {
        wallCandidates.push(pos);
      }
    }
  }

  const shuffledWallCandidates = shuffleDeterministic(wallCandidates, rng);
  let placedWalls = 0;
  for (const candidate of shuffledWallCandidates) {
    if (placedWalls >= 2) break;
    tiles[candidate.y]![candidate.x] = 'wall';
    if (isBoardConnected(tiles)) {
      placedWalls += 1;
    } else {
      tiles[candidate.y]![candidate.x] = 'floor';
    }
  }

  // Place 1 Data Pit in middle rows (y in [1..3]), avoiding player start and preserving full floor connectivity.
  let placedPits = 0;
  for (const candidate of shuffledWallCandidates) {
    if (placedPits >= 1) break;
    if (tiles[candidate.y]![candidate.x] !== 'floor') continue;
    tiles[candidate.y]![candidate.x] = 'pit';
    if (isBoardConnected(tiles)) {
      placedPits += 1;
    } else {
      tiles[candidate.y]![candidate.x] = 'floor';
    }
  }

  // Spawn 2 Basic Drones on empty floor tiles in top rows (y in [0..1]).
  const enemyCandidates: GridPos[] = [];
  for (let y = 0; y <= 1; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      if (tiles[y]![x] === 'floor') {
        enemyCandidates.push({ x, y });
      }
    }
  }

  const shuffledEnemyCandidates = shuffleDeterministic(enemyCandidates, rng);
  const selectedSpawns = shuffledEnemyCandidates.slice(0, 2);

  const enemies: EnemyUnit[] = selectedSpawns.map((pos, index) => ({
    id: `drone-${index + 1}`,
    kind: 'drone',
    name: `Drone #${index + 1}`,
    pos,
    hp: 2,
    maxHp: 2,
    moveRange: 1,
    attackDamage: 1
  }));

  const player: PlayerUnit = {
    id: 'vanguard',
    name: 'Vanguard',
    pos: playerStart,
    hp: 4,
    maxHp: 4,
    moveRange: 2,
    attackDamage: 1
  };

  return {
    seed,
    width: GRID_SIZE,
    height: GRID_SIZE,
    tiles,
    cores,
    player,
    enemies
  };
}
