import {
  ORTHOGONAL_DIRS,
  createInitialBoard,
  isInBounds,
  manhattanDistance,
  posEquals,
  posKey
} from './board.ts';
import {
  DEFAULT_MAX_WAVES,
  DEFAULT_SEED,
  type ActionErrorCode,
  type ActionResult,
  type CoreNode,
  type CreateGameOptions,
  type EnemyIntent,
  type EnemyUnit,
  type GamePhase,
  type GameState,
  type GridPos,
  type MoveUndoSnapshot,
  type PlayerSkill,
  type PlayerUnit,
  type RunStats,
  type TurnEvent,
  type UpgradeId
} from './types.ts';
import {
  applyUpgradeToEntities,
  createEmptyStats,
  drawUpgradeChoices
} from './upgrades.ts';
import { spawnEnemiesForWave } from './waves.ts';

interface TargetRef {
  readonly targetType: 'core' | 'player';
  readonly id: string;
  readonly pos: GridPos;
}

interface LineOfSightHit {
  readonly target: TargetRef;
  readonly rayPath: readonly GridPos[];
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

function getEnemyRange(enemy: EnemyUnit): number {
  if (typeof enemy.attackRange === 'number') return enemy.attackRange;
  if (enemy.kind === 'sniper') return 3;
  if (enemy.kind === 'boss') return 2;
  return 1;
}

function isRangedEnemy(enemy: EnemyUnit): boolean {
  return getEnemyRange(enemy) > 1;
}

function getStats(state: GameState): RunStats {
  return state.stats ?? createEmptyStats();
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

function findLineOfSightTarget(
  state: Pick<GameState, 'tiles' | 'enemies'>,
  origin: GridPos,
  enemyId: string,
  maxRange: number,
  targets: readonly TargetRef[]
): LineOfSightHit | null {
  const targetByKey = new Map<string, TargetRef>();
  for (const t of targets) {
    targetByKey.set(posKey(t.pos), t);
  }

  const hits: LineOfSightHit[] = [];

  for (const dir of ORTHOGONAL_DIRS) {
    const pathTiles: GridPos[] = [];
    for (let step = 1; step <= maxRange; step += 1) {
      const next: GridPos = { x: origin.x + dir.x * step, y: origin.y + dir.y * step };
      if (!isInBounds(next)) break;
      if (state.tiles[next.y]?.[next.x] === 'wall') break;

      const blockedByEnemy = state.enemies.some(
        (e) => e.hp > 0 && e.id !== enemyId && posEquals(e.pos, next)
      );
      if (blockedByEnemy) break;

      pathTiles.push(next);
      const hitTarget = targetByKey.get(posKey(next));
      if (hitTarget) {
        hits.push({ target: hitTarget, rayPath: [...pathTiles] });
        break;
      }
    }
  }

  if (hits.length === 0) return null;
  hits.sort((a, b) => compareTargetPriority(a.target, b.target));
  return hits[0] ?? null;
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

export function computeEnemyIntents(
  state: Pick<GameState, 'tiles' | 'player' | 'cores' | 'enemies'>
): EnemyIntent[] {
  const livingTargets = getLivingTargets(state.player, state.cores);
  const simEnemies: EnemyUnit[] = state.enemies.map((e) => ({ ...e }));
  const intents: EnemyIntent[] = [];

  for (let i = 0; i < simEnemies.length; i += 1) {
    const enemy = simEnemies[i];
    if (!enemy || enemy.hp <= 0) continue;

    if (livingTargets.length === 0) {
      intents.push({ enemyId: enemy.id, kind: 'wait' });
      continue;
    }

    const range = getEnemyRange(enemy);

    if (isRangedEnemy(enemy)) {
      const directShot = findLineOfSightTarget(
        { tiles: state.tiles, enemies: simEnemies },
        enemy.pos,
        enemy.id,
        range,
        livingTargets
      );
      if (directShot) {
        intents.push({
          enemyId: enemy.id,
          kind: 'attack',
          targetType: directShot.target.targetType,
          targetId: directShot.target.id,
          targetPos: directShot.target.pos,
          damage: enemy.attackDamage,
          rayPath: directShot.rayPath
        });
        continue;
      }

      // Check 1-step moves that immediately establish clear LOS
      let bestStepShot: { step: GridPos; hit: LineOfSightHit } | null = null;
      for (const dir of ORTHOGONAL_DIRS) {
        const step: GridPos = { x: enemy.pos.x + dir.x, y: enemy.pos.y + dir.y };
        if (!isTileWalkable({ tiles: state.tiles, player: state.player, cores: state.cores, enemies: simEnemies }, step, enemy.id)) {
          continue;
        }
        const hit = findLineOfSightTarget(
          { tiles: state.tiles, enemies: simEnemies },
          step,
          enemy.id,
          range,
          livingTargets
        );
        if (hit && (!bestStepShot || compareTargetPriority(hit.target, bestStepShot.hit.target) < 0)) {
          bestStepShot = { step, hit };
        }
      }

      if (bestStepShot) {
        simEnemies[i] = { ...enemy, pos: bestStepShot.step };
        intents.push({
          enemyId: enemy.id,
          kind: 'move_attack',
          moveTo: bestStepShot.step,
          targetType: bestStepShot.hit.target.targetType,
          targetId: bestStepShot.hit.target.id,
          targetPos: bestStepShot.hit.target.pos,
          damage: enemy.attackDamage,
          rayPath: bestStepShot.hit.rayPath
        });
        continue;
      }

      const nextStep = findNextStepTowardTarget(
        { tiles: state.tiles, player: state.player, cores: state.cores, enemies: simEnemies },
        enemy,
        livingTargets
      );
      if (!nextStep) {
        intents.push({ enemyId: enemy.id, kind: 'wait' });
        continue;
      }
      simEnemies[i] = { ...enemy, pos: nextStep };
      intents.push({
        enemyId: enemy.id,
        kind: 'advance',
        moveTo: nextStep
      });
      continue;
    }

    // Melee archetype (drone, brute)
    const adjacentTarget = findAdjacentTarget(enemy.pos, livingTargets);
    if (adjacentTarget) {
      intents.push({
        enemyId: enemy.id,
        kind: 'attack',
        targetType: adjacentTarget.targetType,
        targetId: adjacentTarget.id,
        targetPos: adjacentTarget.pos,
        damage: enemy.attackDamage
      });
      continue;
    }

    const nextStep = findNextStepTowardTarget(
      { tiles: state.tiles, player: state.player, cores: state.cores, enemies: simEnemies },
      enemy,
      livingTargets
    );

    if (!nextStep) {
      intents.push({ enemyId: enemy.id, kind: 'wait' });
      continue;
    }

    simEnemies[i] = { ...enemy, pos: nextStep };
    const postMoveTarget = findAdjacentTarget(nextStep, livingTargets);
    if (postMoveTarget) {
      intents.push({
        enemyId: enemy.id,
        kind: 'move_attack',
        moveTo: nextStep,
        targetType: postMoveTarget.targetType,
        targetId: postMoveTarget.id,
        targetPos: postMoveTarget.pos,
        damage: enemy.attackDamage
      });
    } else {
      intents.push({
        enemyId: enemy.id,
        kind: 'advance',
        moveTo: nextStep
      });
    }
  }

  return intents;
}

export function createGame(
  seed: number = DEFAULT_SEED,
  options: CreateGameOptions = {}
): GameState {
  const board = createInitialBoard(seed);
  const rawMaxWaves = options.maxWaves;
  const maxWaves =
    typeof rawMaxWaves === 'number' && Number.isFinite(rawMaxWaves)
      ? Math.max(1, Math.trunc(rawMaxWaves))
      : DEFAULT_MAX_WAVES;
  const player: PlayerUnit = {
    ...board.player,
    shield: 0,
    maxShield: 0,
    pushDistance: 1,
    collisionBonus: 0
  };
  const enrichedBoard = { ...board, player };

  return {
    ...enrichedBoard,
    turn: 1,
    wave: 1,
    maxWaves,
    phase: 'player_turn',
    hasMoved: false,
    hasAttacked: false,
    activeSkill: 'pulse_push',
    unlockedUpgrades: [],
    upgradeChoices: [],
    waveDamageTaken: 0,
    stats: createEmptyStats(),
    intents: computeEnemyIntents(enrichedBoard),
    moveUndoStack: [],
    log: [{ type: 'turn_start', turn: 1 }]
  };
}

export function restartGame(
  seed: number = DEFAULT_SEED,
  options: CreateGameOptions = {}
): GameState {
  return createGame(seed, options);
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

  const skill = state.activeSkill ?? 'pulse_push';
  if (skill === 'phase_swap') {
    return state.enemies.filter(
      (enemy) => enemy.hp > 0 && manhattanDistance(state.player.pos, enemy.pos) <= 3
    );
  }

  return state.enemies.filter(
    (enemy) => enemy.hp > 0 && manhattanDistance(state.player.pos, enemy.pos) === 1
  );
}

export function setActiveSkill(state: GameState, skill: PlayerSkill): ActionResult {
  if (isTerminal(state)) {
    return fail(state, 'GAME_OVER');
  }
  if (state.phase === 'upgrade_select') {
    return fail(state, 'UPGRADE_PENDING');
  }
  if (state.phase !== 'player_turn') {
    return fail(state, 'NOT_PLAYER_TURN');
  }
  if (skill === 'phase_swap' && !(state.unlockedUpgrades ?? []).includes('phase_swap')) {
    return fail(state, 'SKILL_LOCKED');
  }
  return {
    ok: true,
    state: {
      ...state,
      activeSkill: skill
    },
    events: []
  };
}

export function movePlayer(state: GameState, target: GridPos): ActionResult {
  if (isTerminal(state)) {
    return fail(state, 'GAME_OVER');
  }
  if (state.phase === 'upgrade_select') {
    return fail(state, 'UPGRADE_PENDING');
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

  const movedPlayer: PlayerUnit = {
    ...state.player,
    pos: { x: target.x, y: target.y }
  };

  const prevStack = state.moveUndoStack ?? [];
  const nextUndoStack: readonly MoveUndoSnapshot[] = state.hasAttacked
    ? []
    : [...prevStack, { playerPos: state.player.pos, intents: state.intents }];

  const nextState: GameState = {
    ...state,
    player: movedPlayer,
    hasMoved: true,
    intents: state.intents,
    moveUndoStack: nextUndoStack,
    log: [...state.log, event]
  };

  return {
    ok: true,
    state: nextState,
    events: [event]
  };
}

export function canUndoMove(state: GameState): boolean {
  return (
    state.phase === 'player_turn' &&
    !state.hasAttacked &&
    (state.moveUndoStack?.length ?? 0) > 0
  );
}

export function undoMove(state: GameState): ActionResult {
  if (isTerminal(state)) {
    return fail(state, 'GAME_OVER');
  }
  if (state.phase === 'upgrade_select') {
    return fail(state, 'UPGRADE_PENDING');
  }
  if (state.phase !== 'player_turn') {
    return fail(state, 'NOT_PLAYER_TURN');
  }
  if (state.hasAttacked) {
    return fail(state, 'CANNOT_UNDO_AFTER_ATTACK');
  }
  const stack = state.moveUndoStack ?? [];
  if (stack.length === 0) {
    return fail(state, 'NOTHING_TO_UNDO');
  }

  const snapshot = stack[stack.length - 1]!;
  const event: TurnEvent = {
    type: 'player_move_undo',
    from: state.player.pos,
    to: snapshot.playerPos
  };

  const restoredPlayer: PlayerUnit = {
    ...state.player,
    pos: { x: snapshot.playerPos.x, y: snapshot.playerPos.y }
  };

  const nextState: GameState = {
    ...state,
    player: restoredPlayer,
    hasMoved: false,
    intents: snapshot.intents,
    moveUndoStack: stack.slice(0, -1),
    log: [...state.log, event]
  };

  return {
    ok: true,
    state: nextState,
    events: [event]
  };
}

function resolveWaveClearOrVictory(params: {
  readonly state: GameState;
  readonly player: PlayerUnit;
  readonly cores: readonly CoreNode[];
  readonly updatedEnemies: readonly EnemyUnit[];
  readonly stats: RunStats;
  readonly waveDamageTaken: number;
  readonly events: TurnEvent[];
}): {
  readonly phase: GamePhase;
  readonly stats: RunStats;
  readonly upgradeChoices: readonly UpgradeId[];
} {
  const { state, player, cores, updatedEnemies, events, waveDamageTaken } = params;
  let stats = params.stats;
  const hasLivingCore = cores.some((c) => c.hp > 0);

  // G3: Defeat (Player lost or all Cores lost) ALWAYS takes priority over wave clear / victory.
  if (player.hp <= 0) {
    events.push({
      type: 'game_over',
      outcome: 'defeat',
      reason: 'Vanguard mech destroyed.'
    });
    return { phase: 'defeat', stats, upgradeChoices: [] };
  }

  if (!hasLivingCore) {
    events.push({
      type: 'game_over',
      outcome: 'defeat',
      reason: 'All Core Nodes destroyed.'
    });
    return { phase: 'defeat', stats, upgradeChoices: [] };
  }

  if (updatedEnemies.length === 0) {
    const currentWave = state.wave ?? 1;
    const maxWaves = state.maxWaves ?? 1;
    const flawless = waveDamageTaken === 0;
    if (flawless) {
      stats = { ...stats, flawlessWaves: stats.flawlessWaves + 1 };
    }
    events.push({
      type: 'wave_cleared',
      wave: currentWave,
      flawless
    });

    if (currentWave < maxWaves) {
      const choices = drawUpgradeChoices(
        state.seed,
        currentWave,
        state.unlockedUpgrades ?? [],
        player
      );
      return { phase: 'upgrade_select', stats, upgradeChoices: choices };
    }

    events.push({
      type: 'game_over',
      outcome: 'victory',
      reason:
        maxWaves > 1
          ? `All ${maxWaves} waves neutralized. Overlord terminated.`
          : 'All invading Drones neutralized.'
    });
    return { phase: 'victory', stats, upgradeChoices: [] };
  }

  return { phase: 'player_turn', stats, upgradeChoices: [] };
}

export function attackEnemy(state: GameState, target: GridPos): ActionResult {
  if (isTerminal(state)) {
    return fail(state, 'GAME_OVER');
  }
  if (state.phase === 'upgrade_select') {
    return fail(state, 'UPGRADE_PENDING');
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

  const enemyIndex = state.enemies.findIndex((e) => e.hp > 0 && posEquals(e.pos, target));
  const enemy = enemyIndex >= 0 ? state.enemies[enemyIndex] : undefined;
  if (!enemy) {
    return fail(state, 'INVALID_TARGET');
  }

  const activeSkill = state.activeSkill ?? 'pulse_push';

  // Phase Swap secondary protocol skill
  if (activeSkill === 'phase_swap') {
    if (!(state.unlockedUpgrades ?? []).includes('phase_swap')) {
      return fail(state, 'SKILL_LOCKED');
    }
    if (manhattanDistance(state.player.pos, enemy.pos) > 3) {
      return fail(state, 'OUT_OF_RANGE');
    }

    const playerFrom = state.player.pos;
    const enemyFrom = enemy.pos;
    const nextPlayer: PlayerUnit = { ...state.player, pos: enemyFrom };
    const nextEnemies = state.enemies.map((e, idx) =>
      idx === enemyIndex ? { ...e, pos: playerFrom } : e
    );
    const swapDelta = {
      enemyId: enemy.id,
      dx: playerFrom.x - enemyFrom.x,
      dy: playerFrom.y - enemyFrom.y
    };
    const nextIntents = updateLockedIntentsAfterAttack(
      state.intents,
      nextEnemies,
      swapDelta
    );
    const event: TurnEvent = {
      type: 'phase_swap_resolved',
      playerFrom,
      enemyId: enemy.id,
      enemyFrom
    };

    const nextState: GameState = {
      ...state,
      player: nextPlayer,
      enemies: nextEnemies,
      intents: nextIntents,
      hasAttacked: true,
      moveUndoStack: [],
      log: [...state.log, event]
    };

    return { ok: true, state: nextState, events: [event] };
  }

  // Standard Pulse Push
  if (manhattanDistance(state.player.pos, enemy.pos) !== 1) {
    return fail(state, 'OUT_OF_RANGE');
  }

  const damage = state.player.attackDamage;
  const remainingHpAfterHit = Math.max(0, enemy.hp - damage);
  const destroyedByHit = remainingHpAfterHit === 0;

  const workingEnemies: EnemyUnit[] = state.enemies.map((e) => ({ ...e }));
  const workingCores: CoreNode[] = state.cores.map((c) => ({ ...c }));
  workingEnemies[enemyIndex] = { ...enemy, hp: remainingHpAfterHit };

  let stats: RunStats = { ...getStats(state) };
  let waveDamageTaken = state.waveDamageTaken ?? 0;

  if (destroyedByHit) {
    stats = { ...stats, kills: stats.kills + 1 };
  }

  const events: TurnEvent[] = [
    {
      type: 'player_attack',
      targetId: enemy.id,
      targetPos: enemy.pos,
      damage,
      remainingHp: remainingHpAfterHit,
      destroyed: destroyedByHit
    }
  ];

  let pushedDelta: { readonly enemyId: string; readonly dx: number; readonly dy: number } | undefined;
  let finalEnemyPos: GridPos = enemy.pos;

  // G1: Only resolve knockback if the target survived the base hit.
  if (!destroyedByHit) {
    const pushDir: GridPos = {
      x: enemy.pos.x - state.player.pos.x,
      y: enemy.pos.y - state.player.pos.y
    };
    const maxPushSteps = Math.max(1, state.player.pushDistance ?? 1);
    const collisionDamage = 1 + (state.player.collisionBonus ?? 0);
    const startPos = enemy.pos;
    let currentPos = enemy.pos;
    let totalStepsMoved = 0;

    for (let step = 0; step < maxPushSteps; step += 1) {
      const currentEnemy: EnemyUnit = workingEnemies[enemyIndex]!;
      if (currentEnemy.hp <= 0) break;

      const dest: GridPos = {
        x: currentPos.x + pushDir.x,
        y: currentPos.y + pushDir.y
      };
      const isOob = !isInBounds(dest);
      const destTile = isOob ? undefined : state.tiles[dest.y]?.[dest.x];

      if (isOob || destTile === 'wall') {
        const nextHp = Math.max(0, currentEnemy.hp - collisionDamage);
        workingEnemies[enemyIndex] = { ...currentEnemy, hp: nextHp };
        if (nextHp === 0) {
          stats = { ...stats, kills: stats.kills + 1, collisionKills: stats.collisionKills + 1 };
        }
        events.push({
          type: 'collision_damage',
          enemyId: enemy.id,
          enemyPos: currentPos,
          bumpedType: isOob ? 'edge' : 'wall',
          bumpedPos: dest,
          damage: collisionDamage,
          enemyRemainingHp: nextHp,
          enemyDestroyed: nextHp === 0
        });
        break;
      }

      if (destTile === 'pit') {
        if (currentEnemy.isBoss || currentEnemy.kind === 'boss') {
          const bossPitDamage = 2 + (state.player.collisionBonus ?? 0);
          const nextHp = Math.max(0, currentEnemy.hp - bossPitDamage);
          workingEnemies[enemyIndex] = { ...currentEnemy, hp: nextHp };
          if (nextHp === 0) {
            stats = { ...stats, kills: stats.kills + 1, collisionKills: stats.collisionKills + 1 };
          }
          events.push({
            type: 'collision_damage',
            enemyId: enemy.id,
            enemyPos: currentPos,
            bumpedType: 'pit_guard',
            bumpedPos: dest,
            damage: bossPitDamage,
            enemyRemainingHp: nextHp,
            enemyDestroyed: nextHp === 0
          });
        } else {
          workingEnemies[enemyIndex] = { ...currentEnemy, pos: dest, hp: 0 };
          currentPos = dest;
          stats = { ...stats, kills: stats.kills + 1, pitKills: stats.pitKills + 1 };
          events.push({
            type: 'pit_kill',
            enemyId: enemy.id,
            pitPos: dest
          });
        }
        break;
      }

      const bumpedEnemyIdx = workingEnemies.findIndex(
        (e, idx) => idx !== enemyIndex && e.hp > 0 && posEquals(e.pos, dest)
      );
      const bumpedCoreIdx = workingCores.findIndex((c) => c.hp > 0 && posEquals(c.pos, dest));

      if (bumpedEnemyIdx >= 0) {
        const bumped = workingEnemies[bumpedEnemyIdx]!;
        const nextEnemyHp = Math.max(0, currentEnemy.hp - collisionDamage);
        const nextBumpedHp = Math.max(0, bumped.hp - collisionDamage);
        workingEnemies[enemyIndex] = { ...currentEnemy, hp: nextEnemyHp };
        workingEnemies[bumpedEnemyIdx] = { ...bumped, hp: nextBumpedHp };
        if (nextEnemyHp === 0) {
          stats = { ...stats, kills: stats.kills + 1, collisionKills: stats.collisionKills + 1 };
        }
        if (nextBumpedHp === 0) {
          stats = { ...stats, kills: stats.kills + 1, collisionKills: stats.collisionKills + 1 };
        }
        events.push({
          type: 'collision_damage',
          enemyId: enemy.id,
          enemyPos: currentPos,
          bumpedType: 'enemy',
          bumpedId: bumped.id,
          bumpedPos: dest,
          damage: collisionDamage,
          enemyRemainingHp: nextEnemyHp,
          enemyDestroyed: nextEnemyHp === 0,
          bumpedRemainingHp: nextBumpedHp,
          bumpedDestroyed: nextBumpedHp === 0
        });
        break;
      }

      if (bumpedCoreIdx >= 0) {
        const bumpedCore = workingCores[bumpedCoreIdx]!;
        const nextEnemyHp = Math.max(0, currentEnemy.hp - collisionDamage);
        const nextCoreHp = Math.max(0, bumpedCore.hp - collisionDamage);
        workingEnemies[enemyIndex] = { ...currentEnemy, hp: nextEnemyHp };
        workingCores[bumpedCoreIdx] = { ...bumpedCore, hp: nextCoreHp };
        waveDamageTaken += Math.max(0, bumpedCore.hp - nextCoreHp);
        if (nextEnemyHp === 0) {
          stats = { ...stats, kills: stats.kills + 1, collisionKills: stats.collisionKills + 1 };
        }
        events.push({
          type: 'collision_damage',
          enemyId: enemy.id,
          enemyPos: currentPos,
          bumpedType: 'core',
          bumpedId: bumpedCore.id,
          bumpedPos: dest,
          damage: collisionDamage,
          enemyRemainingHp: nextEnemyHp,
          enemyDestroyed: nextEnemyHp === 0,
          bumpedRemainingHp: nextCoreHp,
          bumpedDestroyed: nextCoreHp === 0
        });
        break;
      }

      // Empty floor: advance 1 tile
      currentPos = dest;
      totalStepsMoved += 1;
      workingEnemies[enemyIndex] = { ...currentEnemy, pos: currentPos };
    }

    if (totalStepsMoved > 0 && workingEnemies[enemyIndex]!.hp > 0) {
      pushedDelta = {
        enemyId: enemy.id,
        dx: currentPos.x - startPos.x,
        dy: currentPos.y - startPos.y
      };
      events.splice(1, 0, {
        type: 'push_resolved',
        enemyId: enemy.id,
        from: startPos,
        to: currentPos
      });
    } else if (totalStepsMoved > 0 && workingEnemies[enemyIndex]!.hp === 0 && !events.some((e) => e.type === 'pit_kill')) {
      events.splice(1, 0, {
        type: 'push_resolved',
        enemyId: enemy.id,
        from: startPos,
        to: currentPos
      });
    }

    finalEnemyPos = currentPos;
  }

  // Arc Chain upgrade: jump 1 DMG from finalEnemyPos to an orthogonally adjacent living enemy (lowest ID tie-break)
  if ((state.unlockedUpgrades ?? []).includes('arc_chain')) {
    const arcCandidates = workingEnemies
      .map((e, idx) => ({ enemy: e, idx }))
      .filter(
        ({ enemy: e, idx }) =>
          idx !== enemyIndex && e.hp > 0 && manhattanDistance(finalEnemyPos, e.pos) === 1
      )
      .sort((a, b) => a.enemy.id.localeCompare(b.enemy.id));

    const arcHit = arcCandidates[0];
    if (arcHit) {
      const nextArcHp = Math.max(0, arcHit.enemy.hp - 1);
      workingEnemies[arcHit.idx] = { ...arcHit.enemy, hp: nextArcHp };
      if (nextArcHp === 0) {
        stats = { ...stats, kills: stats.kills + 1 };
      }
      events.push({
        type: 'arc_chain_damage',
        sourcePos: finalEnemyPos,
        targetId: arcHit.enemy.id,
        targetPos: arcHit.enemy.pos,
        damage: 1,
        remainingHp: nextArcHp,
        destroyed: nextArcHp === 0
      });
    }
  }

  const updatedEnemies = workingEnemies.filter((e) => e.hp > 0);
  const outcome = resolveWaveClearOrVictory({
    state,
    player: state.player,
    cores: workingCores,
    updatedEnemies,
    stats,
    waveDamageTaken,
    events
  });

  const nextIntents =
    outcome.phase === 'player_turn'
      ? updateLockedIntentsAfterAttack(state.intents, updatedEnemies, pushedDelta)
      : [];

  const nextState: GameState = {
    ...state,
    cores: workingCores,
    enemies: updatedEnemies,
    hasAttacked: true,
    phase: outcome.phase,
    upgradeChoices: outcome.upgradeChoices,
    waveDamageTaken,
    stats: outcome.stats,
    intents: nextIntents,
    moveUndoStack: [],
    log: [...state.log, ...events]
  };

  return {
    ok: true,
    state: nextState,
    events
  };
}

export function selectUpgrade(state: GameState, upgradeId: UpgradeId): ActionResult {
  if (isTerminal(state)) {
    return fail(state, 'GAME_OVER');
  }
  if (state.phase !== 'upgrade_select') {
    return fail(state, 'NOT_PLAYER_TURN');
  }
  const choices = state.upgradeChoices ?? [];
  if (!choices.includes(upgradeId)) {
    return fail(state, 'INVALID_UPGRADE');
  }

  const nextWave = (state.wave ?? 1) + 1;
  const { player: upgradedPlayer, cores: upgradedCores } = applyUpgradeToEntities(
    upgradeId,
    state.player,
    state.cores
  );
  const nextEnemies = spawnEnemiesForWave({
    seed: state.seed,
    wave: nextWave,
    tiles: state.tiles,
    player: upgradedPlayer,
    cores: upgradedCores
  });

  const nextTurn = state.turn + 1;
  const events: TurnEvent[] = [
    { type: 'upgrade_selected', upgradeId, nextWave },
    { type: 'turn_start', turn: nextTurn }
  ];

  const nextIntents = computeEnemyIntents({
    tiles: state.tiles,
    player: upgradedPlayer,
    cores: upgradedCores,
    enemies: nextEnemies
  });

  const nextState: GameState = {
    ...state,
    player: upgradedPlayer,
    cores: upgradedCores,
    enemies: nextEnemies,
    wave: nextWave,
    turn: nextTurn,
    phase: 'player_turn',
    hasMoved: false,
    hasAttacked: false,
    unlockedUpgrades: [...(state.unlockedUpgrades ?? []), upgradeId],
    upgradeChoices: [],
    waveDamageTaken: 0,
    intents: nextIntents,
    moveUndoStack: [],
    log: [...state.log, ...events]
  };

  return {
    ok: true,
    state: nextState,
    events
  };
}

function shiftPos(pos: GridPos, dx: number, dy: number): GridPos {
  return { x: pos.x + dx, y: pos.y + dy };
}

function updateLockedIntentsAfterAttack(
  prevIntents: readonly EnemyIntent[],
  livingEnemies: readonly EnemyUnit[],
  pushedDelta?: { readonly enemyId: string; readonly dx: number; readonly dy: number }
): EnemyIntent[] {
  const livingIds = new Set(livingEnemies.map((e) => e.id));
  const updated: EnemyIntent[] = [];

  for (const intent of prevIntents) {
    if (!livingIds.has(intent.enemyId)) continue;

    if (pushedDelta && intent.enemyId === pushedDelta.enemyId) {
      const { dx, dy } = pushedDelta;
      if (intent.kind === 'attack') {
        updated.push({
          ...intent,
          targetPos: shiftPos(intent.targetPos, dx, dy),
          rayPath: intent.rayPath?.map((p) => shiftPos(p, dx, dy))
        });
      } else if (intent.kind === 'move_attack') {
        updated.push({
          ...intent,
          moveTo: shiftPos(intent.moveTo, dx, dy),
          targetPos: shiftPos(intent.targetPos, dx, dy),
          rayPath: intent.rayPath?.map((p) => shiftPos(p, dx, dy))
        });
      } else if (intent.kind === 'advance') {
        updated.push({
          ...intent,
          moveTo: shiftPos(intent.moveTo, dx, dy)
        });
      } else {
        updated.push(intent);
      }
    } else {
      updated.push(intent);
    }
  }

  return updated;
}

function resolveLockedTileStrike(
  attacker: EnemyUnit,
  targetPos: GridPos,
  damage: number,
  player: PlayerUnit,
  cores: CoreNode[],
  enemies: EnemyUnit[],
  events: TurnEvent[],
  statsMut: { kills: number; friendlyFireKills: number; damageTaken: number }
): { player: PlayerUnit; defeatReason: string | null } {
  if (!isInBounds(targetPos)) {
    events.push({
      type: 'enemy_attack_miss',
      enemyId: attacker.id,
      targetPos
    });
    return { player, defeatReason: null };
  }

  // Friendly-Fire check: another living enemy standing on the locked tile
  const victimEnemyIdx = enemies.findIndex(
    (e) => e.hp > 0 && e.id !== attacker.id && posEquals(e.pos, targetPos)
  );
  if (victimEnemyIdx >= 0) {
    const victim = enemies[victimEnemyIdx]!;
    const remainingHp = Math.max(0, victim.hp - damage);
    enemies[victimEnemyIdx] = { ...victim, hp: remainingHp };
    if (remainingHp === 0) {
      statsMut.kills += 1;
      statsMut.friendlyFireKills += 1;
    }
    events.push({
      type: 'enemy_attack',
      enemyId: attacker.id,
      targetType: 'enemy',
      targetId: victim.id,
      targetPos,
      damage,
      remainingHp,
      destroyed: remainingHp === 0,
      friendlyFire: true
    });
    return { player, defeatReason: null };
  }

  // Core Node check
  const coreIdx = cores.findIndex((c) => c.hp > 0 && posEquals(c.pos, targetPos));
  if (coreIdx >= 0) {
    const core = cores[coreIdx]!;
    const remainingHp = Math.max(0, core.hp - damage);
    cores[coreIdx] = { ...core, hp: remainingHp };
    statsMut.damageTaken += Math.max(0, core.hp - remainingHp);
    events.push({
      type: 'enemy_attack',
      enemyId: attacker.id,
      targetType: 'core',
      targetId: core.id,
      targetPos: core.pos,
      damage,
      remainingHp,
      destroyed: remainingHp === 0
    });
    if (cores.every((c) => c.hp <= 0)) {
      return { player, defeatReason: 'All Core Nodes destroyed.' };
    }
    return { player, defeatReason: null };
  }

  // Player check (with Aegis Shield absorption)
  if (player.hp > 0 && posEquals(player.pos, targetPos)) {
    const currentShield = player.shield ?? 0;
    if (currentShield > 0) {
      const remainingShield = currentShield - 1;
      const nextPlayer = { ...player, shield: remainingShield };
      events.push({
        type: 'shield_absorbed',
        enemyId: attacker.id,
        remainingShield
      });
      return { player: nextPlayer, defeatReason: null };
    }

    const remainingHp = Math.max(0, player.hp - damage);
    const nextPlayer = { ...player, hp: remainingHp };
    statsMut.damageTaken += Math.max(0, player.hp - remainingHp);
    events.push({
      type: 'enemy_attack',
      enemyId: attacker.id,
      targetType: 'player',
      targetId: nextPlayer.id,
      targetPos: nextPlayer.pos,
      damage,
      remainingHp,
      destroyed: remainingHp === 0
    });
    if (nextPlayer.hp <= 0) {
      return { player: nextPlayer, defeatReason: 'Vanguard mech destroyed.' };
    }
    return { player: nextPlayer, defeatReason: null };
  }

  events.push({
    type: 'enemy_attack_miss',
    enemyId: attacker.id,
    targetPos
  });
  return { player, defeatReason: null };
}

function resolveRayStrike(
  tiles: readonly (readonly string[])[],
  attacker: EnemyUnit,
  rayPath: readonly GridPos[],
  fallbackTargetPos: GridPos,
  damage: number,
  player: PlayerUnit,
  cores: CoreNode[],
  enemies: EnemyUnit[],
  events: TurnEvent[],
  statsMut: { kills: number; friendlyFireKills: number; damageTaken: number }
): { player: PlayerUnit; defeatReason: string | null } {
  for (const pos of rayPath) {
    if (!isInBounds(pos) || tiles[pos.y]?.[pos.x] === 'wall') {
      events.push({
        type: 'enemy_attack_miss',
        enemyId: attacker.id,
        targetPos: pos
      });
      return { player, defeatReason: null };
    }

    const hasEnemy = enemies.some(
      (e) => e.hp > 0 && e.id !== attacker.id && posEquals(e.pos, pos)
    );
    const hasCore = cores.some((c) => c.hp > 0 && posEquals(c.pos, pos));
    const hasPlayer = player.hp > 0 && posEquals(player.pos, pos);

    if (hasEnemy || hasCore || hasPlayer) {
      return resolveLockedTileStrike(
        attacker,
        pos,
        damage,
        player,
        cores,
        enemies,
        events,
        statsMut
      );
    }
  }

  events.push({
    type: 'enemy_attack_miss',
    enemyId: attacker.id,
    targetPos: fallbackTargetPos
  });
  return { player, defeatReason: null };
}

export function endTurn(state: GameState): ActionResult {
  if (isTerminal(state)) {
    return fail(state, 'GAME_OVER');
  }
  if (state.phase === 'upgrade_select') {
    return fail(state, 'UPGRADE_PENDING');
  }
  if (state.phase !== 'player_turn') {
    return fail(state, 'NOT_PLAYER_TURN');
  }

  let player: PlayerUnit = { ...state.player };
  const cores: CoreNode[] = state.cores.map((c) => ({ ...c }));
  const enemies: EnemyUnit[] = state.enemies.map((e) => ({ ...e }));
  const events: TurnEvent[] = [];
  let defeatReason: string | null = null;
  const statsMut = { kills: 0, friendlyFireKills: 0, damageTaken: 0 };

  const intentByEnemyId = new Map<string, EnemyIntent>();
  for (const intent of state.intents) {
    intentByEnemyId.set(intent.enemyId, intent);
  }

  for (let i = 0; i < enemies.length; i += 1) {
    const enemy = enemies[i];
    if (!enemy || enemy.hp <= 0) continue;

    const lockedIntent = intentByEnemyId.get(enemy.id);

    if (lockedIntent) {
      if (lockedIntent.kind === 'wait') {
        continue;
      }

      if (lockedIntent.kind === 'advance') {
        let step: GridPos | null =
          manhattanDistance(enemy.pos, lockedIntent.moveTo) === 1 &&
          isTileWalkable(
            { tiles: state.tiles, player, cores, enemies },
            lockedIntent.moveTo,
            enemy.id
          )
            ? lockedIntent.moveTo
            : null;

        if (!step) {
          const livingTargets = getLivingTargets(player, cores);
          step = findNextStepTowardTarget(
            { tiles: state.tiles, player, cores, enemies },
            enemy,
            livingTargets
          );
        }

        if (step) {
          const from = enemy.pos;
          enemies[i] = { ...enemy, pos: step };
          events.push({
            type: 'enemy_move',
            enemyId: enemy.id,
            from,
            to: step
          });
        }
        continue;
      }

      if (lockedIntent.kind === 'move_attack') {
        let currentPos = enemy.pos;
        let moved = false;
        if (
          manhattanDistance(enemy.pos, lockedIntent.moveTo) === 1 &&
          isTileWalkable(
            { tiles: state.tiles, player, cores, enemies },
            lockedIntent.moveTo,
            enemy.id
          )
        ) {
          const from = enemy.pos;
          currentPos = lockedIntent.moveTo;
          moved = true;
          enemies[i] = { ...enemy, pos: currentPos };
          events.push({
            type: 'enemy_move',
            enemyId: enemy.id,
            from,
            to: currentPos
          });
        }

        if (lockedIntent.rayPath && lockedIntent.rayPath.length > 0) {
          if (moved) {
            const strikeResult = resolveRayStrike(
              state.tiles,
              enemies[i]!,
              lockedIntent.rayPath,
              lockedIntent.targetPos,
              lockedIntent.damage,
              player,
              cores,
              enemies,
              events,
              statsMut
            );
            player = strikeResult.player;
            if (strikeResult.defeatReason) {
              defeatReason = strikeResult.defeatReason;
              break;
            }
          }
        } else if (manhattanDistance(currentPos, lockedIntent.targetPos) === 1) {
          const strikeResult = resolveLockedTileStrike(
            enemies[i]!,
            lockedIntent.targetPos,
            lockedIntent.damage,
            player,
            cores,
            enemies,
            events,
            statsMut
          );
          player = strikeResult.player;
          if (strikeResult.defeatReason) {
            defeatReason = strikeResult.defeatReason;
            break;
          }
        }
        continue;
      }

      if (lockedIntent.kind === 'attack') {
        if (lockedIntent.rayPath && lockedIntent.rayPath.length > 0) {
          const strikeResult = resolveRayStrike(
            state.tiles,
            enemy,
            lockedIntent.rayPath,
            lockedIntent.targetPos,
            lockedIntent.damage,
            player,
            cores,
            enemies,
            events,
            statsMut
          );
          player = strikeResult.player;
          if (strikeResult.defeatReason) {
            defeatReason = strikeResult.defeatReason;
            break;
          }
        } else if (manhattanDistance(enemy.pos, lockedIntent.targetPos) === 1) {
          const strikeResult = resolveLockedTileStrike(
            enemy,
            lockedIntent.targetPos,
            lockedIntent.damage,
            player,
            cores,
            enemies,
            events,
            statsMut
          );
          player = strikeResult.player;
          if (strikeResult.defeatReason) {
            defeatReason = strikeResult.defeatReason;
            break;
          }
        }
        continue;
      }
    }

    // Legacy fallback when state.intents lacks an entry (e.g., Slice 1 synthetic fixtures)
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
      const strikeResult = resolveLockedTileStrike(
        enemies[i]!,
        adjacentTarget.pos,
        enemy.attackDamage,
        player,
        cores,
        enemies,
        events,
        statsMut
      );
      player = strikeResult.player;
      if (strikeResult.defeatReason) {
        defeatReason = strikeResult.defeatReason;
        break;
      }
    }
  }

  const survivingEnemies = enemies.filter((e) => e.hp > 0);
  const prevStats = getStats(state);
  const updatedStats: RunStats = {
    ...prevStats,
    kills: prevStats.kills + statsMut.kills,
    friendlyFireKills: prevStats.friendlyFireKills + statsMut.friendlyFireKills,
    turnsElapsed: prevStats.turnsElapsed + 1
  };
  const nextWaveDamageTaken = (state.waveDamageTaken ?? 0) + statsMut.damageTaken;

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
      enemies: survivingEnemies,
      phase: 'defeat',
      waveDamageTaken: nextWaveDamageTaken,
      stats: updatedStats,
      intents: [],
      moveUndoStack: [],
      log: [...state.log, ...events]
    };

    return {
      ok: true,
      state: defeatedState,
      events
    };
  }

  // If friendly fire wiped out the last surviving enemy, trigger wave clear / victory!
  if (survivingEnemies.length === 0 && state.enemies.length > 0) {
    const outcome = resolveWaveClearOrVictory({
      state,
      player,
      cores,
      updatedEnemies: survivingEnemies,
      stats: updatedStats,
      waveDamageTaken: nextWaveDamageTaken,
      events
    });

    const clearedState: GameState = {
      ...state,
      player,
      cores,
      enemies: survivingEnemies,
      phase: outcome.phase,
      upgradeChoices: outcome.upgradeChoices,
      waveDamageTaken: nextWaveDamageTaken,
      stats: outcome.stats,
      intents: [],
      moveUndoStack: [],
      log: [...state.log, ...events]
    };

    return {
      ok: true,
      state: clearedState,
      events
    };
  }

  const nextTurn = state.turn + 1;
  events.push({ type: 'turn_start', turn: nextTurn });

  const nextState: GameState = {
    ...state,
    player,
    cores,
    enemies: survivingEnemies,
    turn: nextTurn,
    phase: 'player_turn',
    hasMoved: false,
    hasAttacked: false,
    waveDamageTaken: nextWaveDamageTaken,
    stats: updatedStats,
    intents: computeEnemyIntents({
      tiles: state.tiles,
      player,
      cores,
      enemies: survivingEnemies
    }),
    moveUndoStack: [],
    log: [...state.log, ...events]
  };

  return {
    ok: true,
    state: nextState,
    events
  };
}
