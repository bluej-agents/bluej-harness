import {
  isInBounds,
  posEquals,
  posKey,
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

export function getLockedStrikeTargets(
  state: GameState
): Map<string, LockedStrikeTarget> {
  const map = new Map<string, { friendlyFire: boolean; enemyIds: string[] }>();
  if (state.phase === 'victory' || state.phase === 'defeat') {
    return map;
  }

  for (const intent of state.intents) {
    if (intent.kind !== 'attack' && intent.kind !== 'move_attack') continue;
    if (!isInBounds(intent.targetPos)) continue;

    const key = posKey(intent.targetPos);
    const friendly = isFriendlyFireTarget(state, intent.enemyId, intent.targetPos);
    const existing = map.get(key);
    if (existing) {
      existing.enemyIds.push(intent.enemyId);
      if (friendly) {
        existing.friendlyFire = true;
      }
    } else {
      map.set(key, { friendlyFire: friendly, enemyIds: [intent.enemyId] });
    }
  }

  return map;
}

function renderReticle(
  cx: number,
  cy: number,
  friendlyFire: boolean,
  locale: Locale
): string {
  const color = friendlyFire ? '#fbbf24' : '#f43f5e';
  const ringFill = friendlyFire ? 'rgba(251, 191, 36, 0.14)' : 'rgba(244, 63, 94, 0.12)';
  const baitLabel = locale === 'zh' ? '借刀' : 'BAIT';
  const badgeHtml = friendlyFire
    ? `<rect x="${(cx - 22).toFixed(1)}" y="${(cy - 36).toFixed(1)}" width="44" height="16" rx="4" fill="#fbbf24" stroke="#451a03" stroke-width="1"/>
       <text class="intent-bait-badge" x="${cx}" y="${(cy - 24.5).toFixed(1)}" text-anchor="middle" fill="#1c0a00" font-size="10.5" font-weight="800">${baitLabel}</text>`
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
  isOob: boolean
): string {
  const x1 = cellCenter(fromPos.x);
  const y1 = cellCenter(fromPos.y);
  const rawX2 = cellCenter(toPos.x);
  const rawY2 = cellCenter(toPos.y);

  // Clamp out-of-bounds whiff line cleanly near the board edge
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
    <line class="intent-laser-glow ${glowClass}" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${strokeColor}" stroke-width="6" stroke-opacity="0.28" stroke-linecap="round" ${dashAttr}/>
    <line class="intent-laser-core ${glowClass}" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${strokeColor}" stroke-width="2.6" stroke-linecap="round" ${dashAttr} marker-end="url(#${markerId})"/>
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

  if (state.phase !== 'victory' && state.phase !== 'defeat') {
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
        const isOob = !isInBounds(intent.targetPos);
        const friendly = !isOob && isFriendlyFireTarget(state, intent.enemyId, intent.targetPos);
        const cx = cellCenter(intent.targetPos.x);
        const cy = cellCenter(intent.targetPos.y);

        elements.push(`
          <g
            data-intent-enemy="${intent.enemyId}"
            data-intent-kind="attack"
            data-target="${intent.targetPos.x}-${intent.targetPos.y}"
            ${friendly ? 'data-friendly-fire="true"' : ''}
            ${isOob ? 'data-oob="true"' : ''}
          >
            ${renderLaserBeam(enemy.pos, intent.targetPos, friendly, isOob)}
            ${isOob ? '' : renderReticle(cx, cy, friendly, locale)}
          </g>
        `);
      } else if (intent.kind === 'move_attack') {
        const moveInBounds = isInBounds(intent.moveTo);
        const isOob = !isInBounds(intent.targetPos);
        const friendly = !isOob && isFriendlyFireTarget(state, intent.enemyId, intent.targetPos);
        const laserOrigin = moveInBounds ? intent.moveTo : enemy.pos;
        const cx = cellCenter(intent.targetPos.x);
        const cy = cellCenter(intent.targetPos.y);

        elements.push(`
          <g
            data-intent-enemy="${intent.enemyId}"
            data-intent-kind="move_attack"
            data-move-to="${intent.moveTo.x}-${intent.moveTo.y}"
            data-target="${intent.targetPos.x}-${intent.targetPos.y}"
            ${friendly ? 'data-friendly-fire="true"' : ''}
            ${isOob ? 'data-oob="true"' : ''}
          >
            ${moveInBounds ? renderAdvanceVector(enemy.pos, intent.moveTo, true) : ''}
            ${renderLaserBeam(laserOrigin, intent.targetPos, friendly, isOob)}
            ${isOob ? '' : renderReticle(cx, cy, friendly, locale)}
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
