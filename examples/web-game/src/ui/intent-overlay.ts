import {
  isInBounds,
  manhattanDistance,
  posEquals,
  posKey,
  type EnemyUnit,
  type GameState,
  type GridPos
} from '../engine/index.ts';
import type { Locale } from './i18n.ts';

const GRID_STEP = 101.8;
const CELL_HALF = 46.4;

export interface LockedStrikeTarget {
  readonly friendlyFire: boolean;
  readonly enemyIds: readonly string[];
}

export function cellCenter(coord: number): number {
  return Number((coord * GRID_STEP + CELL_HALF).toFixed(1));
}

function shortenSegment(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  trimStart: number,
  trimEnd: number
): { sx: number; sy: number; ex: number; ey: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len <= trimStart + trimEnd + 1) {
    return { sx: x1, sy: y1, ex: x2, ey: y2 };
  }
  const ux = dx / len;
  const uy = dy / len;
  return {
    sx: Number((x1 + ux * trimStart).toFixed(1)),
    sy: Number((y1 + uy * trimStart).toFixed(1)),
    ex: Number((x2 - ux * trimEnd).toFixed(1)),
    ey: Number((y2 - uy * trimEnd).toFixed(1))
  };
}

function isFriendlyFireTarget(
  state: GameState,
  attackerId: string,
  targetPos: GridPos
): boolean {
  if (!isInBounds(targetPos)) return false;
  return state.enemies.some(
    (enemy) => enemy.hp > 0 && enemy.id !== attackerId && posEquals(enemy.pos, targetPos)
  );
}

function resolveEffectiveStrike(
  state: GameState,
  attackerId: string,
  targetPos: GridPos,
  rayPath?: readonly GridPos[]
): { pos: GridPos; friendlyFire: boolean; isOob: boolean } {
  if (rayPath && rayPath.length > 0) {
    for (const tile of rayPath) {
      if (!isInBounds(tile)) {
        return { pos: tile, friendlyFire: false, isOob: true };
      }
      if (state.tiles[tile.y]?.[tile.x] === 'wall') {
        return { pos: tile, friendlyFire: false, isOob: true };
      }
      if (isFriendlyFireTarget(state, attackerId, tile)) {
        return { pos: tile, friendlyFire: true, isOob: false };
      }
      const hasCore = state.cores.some((c) => c.hp > 0 && posEquals(c.pos, tile));
      const hasPlayer = state.player.hp > 0 && posEquals(state.player.pos, tile);
      if (hasCore || hasPlayer) {
        return { pos: tile, friendlyFire: false, isOob: false };
      }
    }
    const endTile = rayPath[rayPath.length - 1] ?? targetPos;
    return { pos: endTile, friendlyFire: false, isOob: !isInBounds(endTile) };
  }

  const isOob = !isInBounds(targetPos);
  return {
    pos: targetPos,
    friendlyFire: !isOob && isFriendlyFireTarget(state, attackerId, targetPos),
    isOob
  };
}

function isMoveToCurrentlyWalkable(
  state: GameState,
  enemy: EnemyUnit,
  moveTo: GridPos
): boolean {
  if (!isInBounds(moveTo)) return false;
  if (manhattanDistance(enemy.pos, moveTo) !== 1) return false;
  if (state.tiles[moveTo.y]?.[moveTo.x] !== 'floor') return false;
  if (state.player.hp > 0 && posEquals(state.player.pos, moveTo)) return false;
  if (state.cores.some((c) => c.hp > 0 && posEquals(c.pos, moveTo))) return false;
  // Allow chaining into tiles vacated by an earlier-ID enemy moving out this turn
  const blocker = state.enemies.find(
    (e) => e.hp > 0 && e.id !== enemy.id && posEquals(e.pos, moveTo)
  );
  if (blocker) {
    const blockerIdx = state.enemies.findIndex((e) => e.id === blocker.id);
    const selfIdx = state.enemies.findIndex((e) => e.id === enemy.id);
    const blockerIntent = state.intents.find((i) => i.enemyId === blocker.id);
    const blockerVacatesFirst =
      blockerIdx >= 0 &&
      blockerIdx < selfIdx &&
      (blockerIntent?.kind === 'advance' || blockerIntent?.kind === 'move_attack') &&
      isInBounds(blockerIntent.moveTo) &&
      !posEquals(blockerIntent.moveTo, moveTo);
    if (!blockerVacatesFirst) return false;
  }
  return true;
}

export function getLockedStrikeTargets(
  state: GameState
): Map<string, LockedStrikeTarget> {
  const map = new Map<string, { friendlyFire: boolean; enemyIds: string[] }>();
  if (
    state.phase === 'victory' ||
    state.phase === 'defeat' ||
    state.phase === 'upgrade_select'
  ) {
    return map;
  }

  for (const intent of state.intents) {
    if (intent.kind !== 'attack' && intent.kind !== 'move_attack') continue;
    const enemy = state.enemies.find((e) => e.hp > 0 && e.id === intent.enemyId);
    if (!enemy) continue;

    if (intent.kind === 'move_attack') {
      const canMove = isMoveToCurrentlyWalkable(state, enemy, intent.moveTo);
      const canStrike = canMove
        ? true
        : !intent.rayPath && manhattanDistance(enemy.pos, intent.targetPos) === 1;
      if (!canStrike) continue;
    } else if (!intent.rayPath && manhattanDistance(enemy.pos, intent.targetPos) !== 1) {
      continue;
    }

    const resolved = resolveEffectiveStrike(
      state,
      intent.enemyId,
      intent.targetPos,
      intent.rayPath
    );
    if (resolved.isOob || !isInBounds(resolved.pos)) continue;

    const key = posKey(resolved.pos);
    const existing = map.get(key);
    if (existing) {
      existing.enemyIds.push(intent.enemyId);
      if (resolved.friendlyFire) {
        existing.friendlyFire = true;
      }
    } else {
      map.set(key, { friendlyFire: resolved.friendlyFire, enemyIds: [intent.enemyId] });
    }
  }

  return map;
}

function renderReticle(
  cx: number,
  cy: number,
  friendlyFire: boolean,
  locale: Locale,
  damage: number
): string {
  const color = friendlyFire ? '#fbbf24' : '#f43f5e';
  const ringFill = friendlyFire ? 'rgba(251, 191, 36, 0.14)' : 'rgba(244, 63, 94, 0.12)';
  const baitLabel = locale === 'zh' ? '借刀' : 'BAIT';
  const badgeHtml = friendlyFire
    ? `<rect x="${(cx - 22).toFixed(1)}" y="${(cy - 36).toFixed(1)}" width="44" height="16" rx="4" fill="#fbbf24" stroke="#451a03" stroke-width="1"/>
       <text class="intent-bait-badge" x="${cx}" y="${(cy - 24.5).toFixed(1)}" text-anchor="middle" fill="#1c0a00" font-size="10.5" font-weight="800">${baitLabel}</text>`
    : damage >= 2
      ? `<rect x="${(cx - 18).toFixed(1)}" y="${(cy - 35).toFixed(1)}" width="36" height="15" rx="4" fill="#e11d48" stroke="#4c0519" stroke-width="1"/>
         <text class="intent-bait-badge" x="${cx}" y="${(cy - 24).toFixed(1)}" text-anchor="middle" fill="#fff1f2" font-size="10" font-weight="800">-${damage}</text>`
      : '';

  return `
    <g class="intent-reticle ${friendlyFire ? 'intent-reticle-friendly' : 'intent-reticle-hostile'}">
      <circle cx="${cx}" cy="${cy}" r="22" fill="${ringFill}" stroke="${color}" stroke-width="2" stroke-dasharray="5 3"/>
      <line x1="${(cx - 28).toFixed(1)}" y1="${cy}" x2="${(cx - 17).toFixed(1)}" y2="${cy}" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
      <line x1="${(cx + 17).toFixed(1)}" y1="${cy}" x2="${(cx + 28).toFixed(1)}" y2="${cy}" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
      <line x1="${cx}" y1="${(cy - 28).toFixed(1)}" x2="${cx}" y2="${(cy - 17).toFixed(1)}" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
      <line x1="${cx}" y1="${(cy + 17).toFixed(1)}" x2="${cx}" y2="${(cy + 28).toFixed(1)}" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
      ${badgeHtml}
    </g>
  `;
}

function renderLaserBeam(
  fromPos: GridPos,
  toPos: GridPos,
  friendlyFire: boolean,
  isOob: boolean,
  heavy: boolean
): string {
  const x1 = cellCenter(fromPos.x);
  const y1 = cellCenter(fromPos.y);
  const rawX2 = cellCenter(toPos.x);
  const rawY2 = cellCenter(toPos.y);

  const x2 = isOob ? Math.max(8, Math.min(492, rawX2)) : rawX2;
  const y2 = isOob ? Math.max(8, Math.min(492, rawY2)) : rawY2;

  const { sx, sy, ex, ey } = shortenSegment(x1, y1, x2, y2, 20, isOob ? 4 : 24);
  const strokeColor = isOob ? '#94a3b8' : friendlyFire ? '#fbbf24' : '#f43f5e';
  const markerId = isOob ? 'arrow-miss' : friendlyFire ? 'arrow-friendly' : 'arrow-laser';
  const dashAttr = isOob ? 'stroke-dasharray="5 5"' : '';
  const glowClass = isOob
    ? 'intent-laser-miss'
    : friendlyFire
      ? 'intent-laser-friendly'
      : 'intent-laser-hostile';

  return `
    <line class="intent-laser-glow ${glowClass}" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${strokeColor}" stroke-width="${heavy ? 8 : 6}" stroke-opacity="0.3" stroke-linecap="round" ${dashAttr}/>
    <line class="intent-laser-core ${glowClass}" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${strokeColor}" stroke-width="${heavy ? 3.4 : 2.6}" stroke-linecap="round" ${dashAttr} marker-end="url(#${markerId})"/>
  `;
}

function renderAdvanceVector(fromPos: GridPos, toPos: GridPos, hasFollowUpStrike: boolean): string {
  const x1 = cellCenter(fromPos.x);
  const y1 = cellCenter(fromPos.y);
  const x2 = cellCenter(toPos.x);
  const y2 = cellCenter(toPos.y);
  const { sx, sy, ex, ey } = shortenSegment(x1, y1, x2, y2, 20, hasFollowUpStrike ? 10 : 18);

  const waypointHtml = hasFollowUpStrike
    ? `<circle cx="${x2}" cy="${y2}" r="6" fill="rgba(245, 158, 11, 0.25)" stroke="#f59e0b" stroke-width="2"/>`
    : '';

  return `
    <line class="intent-advance-line" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="#f59e0b" stroke-width="2.4" stroke-dasharray="6 5" stroke-linecap="round" marker-end="url(#arrow-advance)"/>
    ${waypointHtml}
  `;
}

export function renderIntentOverlay(state: GameState, locale: Locale): string {
  const elements: string[] = [];

  if (
    state.phase !== 'victory' &&
    state.phase !== 'defeat' &&
    state.phase !== 'upgrade_select'
  ) {
    for (const intent of state.intents) {
      if (intent.kind === 'wait') continue;
      const enemy = state.enemies.find((e) => e.hp > 0 && e.id === intent.enemyId);
      if (!enemy) continue;

      if (intent.kind === 'advance') {
        if (!isInBounds(intent.moveTo)) continue;
        elements.push(`
          <g data-intent-enemy="${intent.enemyId}" data-intent-kind="advance" data-move-to="${intent.moveTo.x}-${intent.moveTo.y}">
            ${renderAdvanceVector(enemy.pos, intent.moveTo, false)}
          </g>
        `);
      } else if (intent.kind === 'attack') {
        if (!intent.rayPath && manhattanDistance(enemy.pos, intent.targetPos) !== 1) {
          continue;
        }
        const resolved = resolveEffectiveStrike(
          state,
          intent.enemyId,
          intent.targetPos,
          intent.rayPath
        );
        const cx = cellCenter(resolved.pos.x);
        const cy = cellCenter(resolved.pos.y);

        elements.push(`
          <g
            data-intent-enemy="${intent.enemyId}"
            data-intent-kind="attack"
            data-target="${resolved.pos.x}-${resolved.pos.y}"
            ${resolved.friendlyFire ? 'data-friendly-fire="true"' : ''}
            ${resolved.isOob ? 'data-oob="true"' : ''}
          >
            ${renderLaserBeam(enemy.pos, resolved.pos, resolved.friendlyFire, resolved.isOob, intent.damage >= 2)}
            ${resolved.isOob ? '' : renderReticle(cx, cy, resolved.friendlyFire, locale, intent.damage)}
          </g>
        `);
      } else if (intent.kind === 'move_attack') {
        const canMove = isMoveToCurrentlyWalkable(state, enemy, intent.moveTo);
        const canStrikeFromHere =
          !intent.rayPath && manhattanDistance(enemy.pos, intent.targetPos) === 1;
        if (!canMove && !canStrikeFromHere) {
          continue;
        }

        const resolved = resolveEffectiveStrike(
          state,
          intent.enemyId,
          intent.targetPos,
          intent.rayPath
        );
        const laserOrigin = canMove ? intent.moveTo : enemy.pos;
        const cx = cellCenter(resolved.pos.x);
        const cy = cellCenter(resolved.pos.y);

        elements.push(`
          <g
            data-intent-enemy="${intent.enemyId}"
            data-intent-kind="move_attack"
            data-move-to="${intent.moveTo.x}-${intent.moveTo.y}"
            data-target="${resolved.pos.x}-${resolved.pos.y}"
            ${resolved.friendlyFire ? 'data-friendly-fire="true"' : ''}
            ${resolved.isOob ? 'data-oob="true"' : ''}
          >
            ${canMove ? renderAdvanceVector(enemy.pos, intent.moveTo, true) : ''}
            ${renderLaserBeam(laserOrigin, resolved.pos, resolved.friendlyFire, resolved.isOob, intent.damage >= 2)}
            ${resolved.isOob ? '' : renderReticle(cx, cy, resolved.friendlyFire, locale, intent.damage)}
          </g>
        `);
      }
    }
  }

  return `
    <svg
      class="intent-overlay"
      data-testid="intent-overlay"
      viewBox="0 0 500 500"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <marker id="arrow-advance" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 1 1 L 9 5 L 1 9 z" fill="#f59e0b"/>
        </marker>
        <marker id="arrow-laser" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
          <path d="M 1 1 L 9 5 L 1 9 z" fill="#f43f5e"/>
        </marker>
        <marker id="arrow-friendly" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 1 1 L 9 5 L 1 9 z" fill="#fbbf24"/>
        </marker>
        <marker id="arrow-miss" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 1 1 L 9 5 L 1 9 z" fill="#94a3b8"/>
        </marker>
      </defs>
      ${elements.join('')}
    </svg>
  `;
}
