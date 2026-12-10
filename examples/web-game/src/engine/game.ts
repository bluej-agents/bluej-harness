import {
  ORTHOGONAL_DIRS,
  createInitialBoard,
  isInBounds,
  manhattanDistance,
  posEquals,
  posKey
} from './board.ts';
import {
  DEFAULT_SEED,
  type ActionErrorCode,
  type ActionResult,
  type CoreNode,
  type EnemyUnit,
  type GameState,
  type GridPos,
  type PlayerUnit,
  type TurnEvent
} from './types.ts';

interface TargetRef {
  readonly targetType: 'core' | 'player';
  readonly id: string;
  readonly pos: GridPos;
}

function fail(state: GameState, error: ActionErrorCode): ActionResult {
  return {
    ok: false,
    state,
    error,
    events: []
  };
}

function isTerminal(state: GameState): boolean {
  return state.phase === 'victory' || state.phase === 'defeat';
}

function isTileOccupiedByEntity(
  tilesOwner: {
    readonly player: PlayerUnit;
    readonly cores: readonly CoreNode[];
    readonly enemies: readonly EnemyUnit[];
  },
  pos: GridPos,
  ignoreEnemyId?: string
): boolean {
  if (tilesOwner.player.hp > 0 && posEquals(tilesOwner.player.pos, pos)) {
    return true;
  }
  if (tilesOwner.cores.some((core) => core.hp > 0 && posEquals(core.pos, pos))) {
    return true;
  }
  if (
    tilesOwner.enemies.some(
      (enemy) => enemy.hp > 0 && enemy.id !== ignoreEnemyId && posEquals(enemy.pos, pos)
    )
  ) {
    return true;
  }
  return false;
}

function isTileWalkable(
  state: Pick<GameState, 'tiles' | 'player' | 'cores' | 'enemies'>,
  pos: GridPos,
  ignoreEnemyId?: string
): boolean {
  if (!isInBounds(pos)) return false;
  if (state.tiles[pos.y]?.[pos.x] !== 'floor') return false;
  return !isTileOccupiedByEntity(state, pos, ignoreEnemyId);
}

function compareTargetPriority(a: TargetRef, b: TargetRef): number {
  if (a.targetType !== b.targetType) {
    return a.targetType === 'core' ? -1 : 1;
  }
  if (a.pos.y !== b.pos.y) {
    return a.pos.y - b.pos.y;
  }
  return a.pos.x - b.pos.x;
}

function getLivingTargets(
  player: PlayerUnit,
  cores: readonly CoreNode[]
): TargetRef[] {
  const targets: TargetRef[] = [];
  for (const core of cores) {
    if (core.hp > 0) {
      targets.push({ targetType: 'core', id: core.id, pos: core.pos });
    }
  }
  if (player.hp > 0) {
    targets.push({ targetType: 'player', id: player.id, pos: player.pos });
  }
  return targets.sort(compareTargetPriority);
}

function findAdjacentTarget(
  pos: GridPos,
  targets: readonly TargetRef[]
): TargetRef | null {
  for (const target of targets) {
    if (manhattanDistance(pos, target.pos) === 1) {
      return target;
    }
  }
  return null;
}

function findNextStepTowardTarget(
  state: Pick<GameState, 'tiles' | 'player' | 'cores' | 'enemies'>,
  enemy: EnemyUnit,
  targets: readonly TargetRef[]
): GridPos | null {
  if (targets.length === 0) return null;

  const targetByKey = new Map<string, TargetRef>();
  for (const target of targets) {
    targetByKey.set(posKey(target.pos), target);
  }

  interface QueueNode {
    readonly pos: GridPos;
    readonly firstStep: GridPos;
    readonly dist: number;
  }

  const visited = new Set<string>([posKey(enemy.pos)]);
  const queue: QueueNode[] = [];
  const reached = new Map<string, { target: TargetRef; firstStep: GridPos; dist: number }>();

  // Seed BFS with valid orthogonal first steps in deterministic ORTHOGONAL_DIRS order.
  for (const dir of ORTHOGONAL_DIRS) {
    const next: GridPos = { x: enemy.pos.x + dir.x, y: enemy.pos.y + dir.y };
    if (!isTileWalkable(state, next, enemy.id)) continue;
    const key = posKey(next);
    visited.add(key);
    queue.push({ pos: next, firstStep: next, dist: 1 });
  }

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;

    for (const dir of ORTHOGONAL_DIRS) {
      const next: GridPos = { x: current.pos.x + dir.x, y: current.pos.y + dir.y };
      if (!isInBounds(next)) continue;

      const key = posKey(next);
      const hitTarget = targetByKey.get(key);
      if (hitTarget) {
        if (!reached.has(hitTarget.id)) {
          reached.set(hitTarget.id, {
            target: hitTarget,
            firstStep: current.firstStep,
            dist: current.dist + 1
          });
        }
        continue;
      }

      if (visited.has(key)) continue;
      if (!isTileWalkable(state, next, enemy.id)) continue;

      visited.add(key);
      queue.push({
        pos: next,
        firstStep: current.firstStep,
        dist: current.dist + 1
      });
    }
  }

  const candidates = [...reached.values()];
  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((a, b) => {
    if (a.dist !== b.dist) return a.dist - b.dist;
    return compareTargetPriority(a.target, b.target);
  });

  return candidates[0]?.firstStep ?? null;
}

export function createGame(seed: number = DEFAULT_SEED): GameState {
  const board = createInitialBoard(seed);
  return {
    ...board,
    turn: 1,
    phase: 'player_turn',
    hasMoved: false,
    hasAttacked: false,
    log: [{ type: 'turn_start', turn: 1 }]
  };
}

export function restartGame(seed: number = DEFAULT_SEED): GameState {
  return createGame(seed);
}

export function getReachableTiles(state: GameState): GridPos[] {
  if (isTerminal(state) || state.phase !== 'player_turn' || state.hasMoved) {
    return [];
  }

  const start = state.player.pos;
  const maxSteps = state.player.moveRange;
  const visited = new Set<string>([posKey(start)]);
  const queue: Array<{ pos: GridPos; dist: number }> = [{ pos: start, dist: 0 }];
  const reachable: GridPos[] = [];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    if (current.dist >= maxSteps) continue;

    for (const dir of ORTHOGONAL_DIRS) {
      const next: GridPos = { x: current.pos.x + dir.x, y: current.pos.y + dir.y };
      const key = posKey(next);
      if (visited.has(key)) continue;
      if (!isTileWalkable(state, next)) continue;

      visited.add(key);
      reachable.push(next);
      queue.push({ pos: next, dist: current.dist + 1 });
    }
  }

  return reachable;
}

export function getAttackableTargets(state: GameState): EnemyUnit[] {
  if (isTerminal(state) || state.phase !== 'player_turn' || state.hasAttacked) {
    return [];
  }

  return state.enemies.filter(
    (enemy) => enemy.hp > 0 && manhattanDistance(state.player.pos, enemy.pos) === 1
  );
}

export function movePlayer(state: GameState, target: GridPos): ActionResult {
  if (isTerminal(state)) {
    return fail(state, 'GAME_OVER');
  }
  if (state.phase !== 'player_turn') {
    return fail(state, 'NOT_PLAYER_TURN');
  }
  if (state.hasMoved) {
    return fail(state, 'ALREADY_MOVED');
  }
  if (!isInBounds(target)) {
    return fail(state, 'OUT_OF_BOUNDS');
  }
  if (!isTileWalkable(state, target)) {
    return fail(state, 'TILE_BLOCKED');
  }

  const reachable = getReachableTiles(state);
  if (!reachable.some((pos) => posEquals(pos, target))) {
    return fail(state, 'OUT_OF_RANGE');
  }

  const event: TurnEvent = {
    type: 'player_move',
    from: state.player.pos,
    to: target
  };

  const nextState: GameState = {
    ...state,
    player: {
      ...state.player,
      pos: { x: target.x, y: target.y }
    },
    hasMoved: true,
    log: [...state.log, event]
  };

  return {
    ok: true,
    state: nextState,
    events: [event]
  };
}

export function attackEnemy(state: GameState, target: GridPos): ActionResult {
  if (isTerminal(state)) {
    return fail(state, 'GAME_OVER');
  }
  if (state.phase !== 'player_turn') {
    return fail(state, 'NOT_PLAYER_TURN');
  }
  if (state.hasAttacked) {
    return fail(state, 'ALREADY_ATTACKED');
  }
  if (!isInBounds(target)) {
    return fail(state, 'OUT_OF_BOUNDS');
  }

  const enemy = state.enemies.find((e) => e.hp > 0 && posEquals(e.pos, target));
  if (!enemy) {
    return fail(state, 'INVALID_TARGET');
  }

  if (manhattanDistance(state.player.pos, enemy.pos) !== 1) {
    return fail(state, 'OUT_OF_RANGE');
  }

  const damage = state.player.attackDamage;
  const remainingHp = Math.max(0, enemy.hp - damage);
  const destroyed = remainingHp === 0;

  const updatedEnemies: EnemyUnit[] = state.enemies
    .map((e) => (e.id === enemy.id ? { ...e, hp: remainingHp } : e))
    .filter((e) => e.hp > 0);

  const events: TurnEvent[] = [
    {
      type: 'player_attack',
      targetId: enemy.id,
      targetPos: enemy.pos,
      damage,
      remainingHp,
      destroyed
    }
  ];

  const hasLivingCore = state.cores.some((c) => c.hp > 0);
  const isVictory = updatedEnemies.length === 0 && state.player.hp > 0 && hasLivingCore;

  if (isVictory) {
    events.push({
      type: 'game_over',
      outcome: 'victory',
      reason: 'All invading Drones neutralized.'
    });
  }

  const nextState: GameState = {
    ...state,
    enemies: updatedEnemies,
    hasAttacked: true,
    phase: isVictory ? 'victory' : state.phase,
    log: [...state.log, ...events]
  };

  return {
    ok: true,
    state: nextState,
    events
  };
}

export function endTurn(state: GameState): ActionResult {
  if (isTerminal(state)) {
    return fail(state, 'GAME_OVER');
  }
  if (state.phase !== 'player_turn') {
    return fail(state, 'NOT_PLAYER_TURN');
  }

  let player: PlayerUnit = { ...state.player };
  let cores: CoreNode[] = state.cores.map((c) => ({ ...c }));
  const enemies: EnemyUnit[] = state.enemies.map((e) => ({ ...e }));
  const events: TurnEvent[] = [];
  let defeatReason: string | null = null;

  for (let i = 0; i < enemies.length; i += 1) {
    const enemy = enemies[i];
    if (!enemy || enemy.hp <= 0) continue;

    const livingTargets = getLivingTargets(player, cores);
    if (livingTargets.length === 0) break;

    let adjacentTarget = findAdjacentTarget(enemy.pos, livingTargets);

    if (!adjacentTarget) {
      const nextStep = findNextStepTowardTarget(
        { tiles: state.tiles, player, cores, enemies },
        enemy,
        livingTargets
      );

      if (nextStep) {
        const from = enemy.pos;
        enemies[i] = { ...enemy, pos: nextStep };
        events.push({
          type: 'enemy_move',
          enemyId: enemy.id,
          from,
          to: nextStep
        });
        adjacentTarget = findAdjacentTarget(nextStep, livingTargets);
      }
    }

    if (adjacentTarget) {
      const damage = enemy.attackDamage;
      if (adjacentTarget.targetType === 'core') {
        const coreIndex = cores.findIndex((c) => c.id === adjacentTarget.id);
        const core = coreIndex >= 0 ? cores[coreIndex] : undefined;
        if (core) {
          const remainingHp = Math.max(0, core.hp - damage);
          cores[coreIndex] = { ...core, hp: remainingHp };
          events.push({
            type: 'enemy_attack',
            enemyId: enemy.id,
            targetType: 'core',
            targetId: core.id,
            targetPos: core.pos,
            damage,
            remainingHp,
            destroyed: remainingHp === 0
          });
        }
      } else {
        const remainingHp = Math.max(0, player.hp - damage);
        player = { ...player, hp: remainingHp };
        events.push({
          type: 'enemy_attack',
          enemyId: enemy.id,
          targetType: 'player',
          targetId: player.id,
          targetPos: player.pos,
          damage,
          remainingHp,
          destroyed: remainingHp === 0
        });
      }

      if (player.hp <= 0) {
        defeatReason = 'Vanguard mech destroyed.';
        break;
      }
      if (cores.every((c) => c.hp <= 0)) {
        defeatReason = 'All Core Nodes destroyed.';
        break;
      }
    }
  }

  if (defeatReason) {
    events.push({
      type: 'game_over',
      outcome: 'defeat',
      reason: defeatReason
    });

    const defeatedState: GameState = {
      ...state,
      player,
      cores,
      enemies,
      phase: 'defeat',
      log: [...state.log, ...events]
    };

    return {
      ok: true,
      state: defeatedState,
      events
    };
  }

  const nextTurn = state.turn + 1;
  events.push({ type: 'turn_start', turn: nextTurn });

  const nextState: GameState = {
    ...state,
    player,
    cores,
    enemies,
    turn: nextTurn,
    phase: 'player_turn',
    hasMoved: false,
    hasAttacked: false,
    log: [...state.log, ...events]
  };

  return {
    ok: true,
    state: nextState,
    events
  };
}
