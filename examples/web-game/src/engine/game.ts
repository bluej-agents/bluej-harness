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
  type EnemyIntent,
  type EnemyUnit,
  type GamePhase,
  type GameState,
  type GridPos,
  type MoveUndoSnapshot,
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

export function createGame(seed: number = DEFAULT_SEED): GameState {
  const board = createInitialBoard(seed);
  return {
    ...board,
    turn: 1,
    phase: 'player_turn',
    hasMoved: false,
    hasAttacked: false,
    intents: computeEnemyIntents(board),
    moveUndoStack: [],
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

  const enemyIndex = state.enemies.findIndex((e) => e.hp > 0 && posEquals(e.pos, target));
  const enemy = enemyIndex >= 0 ? state.enemies[enemyIndex] : undefined;
  if (!enemy) {
    return fail(state, 'INVALID_TARGET');
  }

  if (manhattanDistance(state.player.pos, enemy.pos) !== 1) {
    return fail(state, 'OUT_OF_RANGE');
  }

  const damage = state.player.attackDamage;
  const remainingHpAfterHit = Math.max(0, enemy.hp - damage);
  const destroyedByHit = remainingHpAfterHit === 0;

  const workingEnemies: EnemyUnit[] = state.enemies.map((e) => ({ ...e }));
  const workingCores: CoreNode[] = state.cores.map((c) => ({ ...c }));
  workingEnemies[enemyIndex] = { ...enemy, hp: remainingHpAfterHit };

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

  // G1: Only resolve knockback if the target survived the base hit.
  if (!destroyedByHit) {
    const pushDir: GridPos = {
      x: enemy.pos.x - state.player.pos.x,
      y: enemy.pos.y - state.player.pos.y
    };
    const dest: GridPos = {
      x: enemy.pos.x + pushDir.x,
      y: enemy.pos.y + pushDir.y
    };

    const collisionDamage = 1;
    const isOob = !isInBounds(dest);
    const destTile = isOob ? undefined : state.tiles[dest.y]?.[dest.x];

    if (isOob || destTile === 'wall') {
      // G2: Out-of-bounds edge or wall stops knockback and deals +1 collision damage.
      const nextHp = Math.max(0, remainingHpAfterHit - collisionDamage);
      workingEnemies[enemyIndex] = { ...workingEnemies[enemyIndex]!, hp: nextHp };
      events.push({
        type: 'collision_damage',
        enemyId: enemy.id,
        enemyPos: enemy.pos,
        bumpedType: isOob ? 'edge' : 'wall',
        bumpedPos: dest,
        damage: collisionDamage,
        enemyRemainingHp: nextHp,
        enemyDestroyed: nextHp === 0
      });
    } else if (destTile === 'pit') {
      // Data Pit: instant kill
      workingEnemies[enemyIndex] = { ...workingEnemies[enemyIndex]!, pos: dest, hp: 0 };
      events.push({
        type: 'pit_kill',
        enemyId: enemy.id,
        pitPos: dest
      });
    } else {
      const bumpedEnemyIdx = workingEnemies.findIndex(
        (e, idx) => idx !== enemyIndex && e.hp > 0 && posEquals(e.pos, dest)
      );
      const bumpedCoreIdx = workingCores.findIndex((c) => c.hp > 0 && posEquals(c.pos, dest));

      if (bumpedEnemyIdx >= 0) {
        const bumped = workingEnemies[bumpedEnemyIdx]!;
        const nextEnemyHp = Math.max(0, remainingHpAfterHit - collisionDamage);
        const nextBumpedHp = Math.max(0, bumped.hp - collisionDamage);
        workingEnemies[enemyIndex] = { ...workingEnemies[enemyIndex]!, hp: nextEnemyHp };
        workingEnemies[bumpedEnemyIdx] = { ...bumped, hp: nextBumpedHp };
        events.push({
          type: 'collision_damage',
          enemyId: enemy.id,
          enemyPos: enemy.pos,
          bumpedType: 'enemy',
          bumpedId: bumped.id,
          bumpedPos: dest,
          damage: collisionDamage,
          enemyRemainingHp: nextEnemyHp,
          enemyDestroyed: nextEnemyHp === 0,
          bumpedRemainingHp: nextBumpedHp,
          bumpedDestroyed: nextBumpedHp === 0
        });
      } else if (bumpedCoreIdx >= 0) {
        const bumpedCore = workingCores[bumpedCoreIdx]!;
        const nextEnemyHp = Math.max(0, remainingHpAfterHit - collisionDamage);
        const nextCoreHp = Math.max(0, bumpedCore.hp - collisionDamage);
        workingEnemies[enemyIndex] = { ...workingEnemies[enemyIndex]!, hp: nextEnemyHp };
        workingCores[bumpedCoreIdx] = { ...bumpedCore, hp: nextCoreHp };
        events.push({
          type: 'collision_damage',
          enemyId: enemy.id,
          enemyPos: enemy.pos,
          bumpedType: 'core',
          bumpedId: bumpedCore.id,
          bumpedPos: dest,
          damage: collisionDamage,
          enemyRemainingHp: nextEnemyHp,
          enemyDestroyed: nextEnemyHp === 0,
          bumpedRemainingHp: nextCoreHp,
          bumpedDestroyed: nextCoreHp === 0
        });
      } else {
        // Empty floor: slide target 1 tile
        workingEnemies[enemyIndex] = { ...workingEnemies[enemyIndex]!, pos: dest };
        pushedDelta = { enemyId: enemy.id, dx: pushDir.x, dy: pushDir.y };
        events.push({
          type: 'push_resolved',
          enemyId: enemy.id,
          from: enemy.pos,
          to: dest
        });
      }
    }
  }

  const updatedEnemies = workingEnemies.filter((e) => e.hp > 0);
  const hasLivingCore = workingCores.some((c) => c.hp > 0);

  // G3: Defeat (all Cores lost or Player lost) takes priority over Victory on mutual destruction.
  let nextPhase: GamePhase = state.phase;
  if (state.player.hp <= 0) {
    nextPhase = 'defeat';
    events.push({
      type: 'game_over',
      outcome: 'defeat',
      reason: 'Vanguard mech destroyed.'
    });
  } else if (!hasLivingCore) {
    nextPhase = 'defeat';
    events.push({
      type: 'game_over',
      outcome: 'defeat',
      reason: 'All Core Nodes destroyed.'
    });
  } else if (updatedEnemies.length === 0) {
    nextPhase = 'victory';
    events.push({
      type: 'game_over',
      outcome: 'victory',
      reason: 'All invading Drones neutralized.'
    });
  }

  const nextIntents =
    nextPhase === 'player_turn'
      ? updateLockedIntentsAfterAttack(state.intents, updatedEnemies, pushedDelta)
      : [];

  const nextState: GameState = {
    ...state,
    cores: workingCores,
    enemies: updatedEnemies,
    hasAttacked: true,
    phase: nextPhase,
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
          targetPos: shiftPos(intent.targetPos, dx, dy)
        });
      } else if (intent.kind === 'move_attack') {
        updated.push({
          ...intent,
          moveTo: shiftPos(intent.moveTo, dx, dy),
          targetPos: shiftPos(intent.targetPos, dx, dy)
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
  events: TurnEvent[]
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

  // Player check
  if (player.hp > 0 && posEquals(player.pos, targetPos)) {
    const remainingHp = Math.max(0, player.hp - damage);
    const nextPlayer = { ...player, hp: remainingHp };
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

  // Empty tile, wall, pit, or already destroyed unit -> harmless miss
  events.push({
    type: 'enemy_attack_miss',
    enemyId: attacker.id,
    targetPos
  });
  return { player, defeatReason: null };
}

export function endTurn(state: GameState): ActionResult {
  if (isTerminal(state)) {
    return fail(state, 'GAME_OVER');
  }
  if (state.phase !== 'player_turn') {
    return fail(state, 'NOT_PLAYER_TURN');
  }

  let player: PlayerUnit = { ...state.player };
  const cores: CoreNode[] = state.cores.map((c) => ({ ...c }));
  const enemies: EnemyUnit[] = state.enemies.map((e) => ({ ...e }));
  const events: TurnEvent[] = [];
  let defeatReason: string | null = null;

  const intentByEnemyId = new Map<string, EnemyIntent>();
  for (const intent of state.intents) {
    intentByEnemyId.set(intent.enemyId, intent);
  }

  for (let i = 0; i < enemies.length; i += 1) {
    const enemy = enemies[i];
    // FF1: Skip any enemy already killed earlier in this enemy phase (e.g., by friendly fire)
    if (!enemy || enemy.hp <= 0) continue;

    const lockedIntent = intentByEnemyId.get(enemy.id);

    if (lockedIntent) {
      if (lockedIntent.kind === 'wait') {
        continue;
      }

      if (lockedIntent.kind === 'advance') {
        let step: GridPos | null = isTileWalkable(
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
        if (
          isTileWalkable(
            { tiles: state.tiles, player, cores, enemies },
            lockedIntent.moveTo,
            enemy.id
          )
        ) {
          const from = enemy.pos;
          currentPos = lockedIntent.moveTo;
          enemies[i] = { ...enemy, pos: currentPos };
          events.push({
            type: 'enemy_move',
            enemyId: enemy.id,
            from,
            to: currentPos
          });
        }

        if (manhattanDistance(currentPos, lockedIntent.targetPos) === 1) {
          const strikeResult = resolveLockedTileStrike(
            enemies[i]!,
            lockedIntent.targetPos,
            lockedIntent.damage,
            player,
            cores,
            enemies,
            events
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
        if (manhattanDistance(enemy.pos, lockedIntent.targetPos) === 1) {
          const strikeResult = resolveLockedTileStrike(
            enemy,
            lockedIntent.targetPos,
            lockedIntent.damage,
            player,
            cores,
            enemies,
            events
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
        events
      );
      player = strikeResult.player;
      if (strikeResult.defeatReason) {
        defeatReason = strikeResult.defeatReason;
        break;
      }
    }
  }

  const survivingEnemies = enemies.filter((e) => e.hp > 0);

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
