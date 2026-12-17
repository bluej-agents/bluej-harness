import {
  canUndoMove,
  getAttackableTargets,
  getReachableTiles,
  posEquals,
  posKey,
  type ActionErrorCode,
  type GameState,
  type GridPos
} from '../engine/index.ts';
import {
  formatActionError,
  formatEnemyBadge,
  formatTurnEvent,
  getMessages,
  type Locale
} from './i18n.ts';
import { coreIcon, droneIcon, mechIcon, pitIcon, renderHpBar, wallIcon } from './icons.ts';
import { getLockedStrikeTargets, renderIntentOverlay } from './intent-overlay.ts';

export interface UiRenderOptions {
  readonly locale: Locale;
  readonly feedbackError?: ActionErrorCode;
  readonly onCellClick: (pos: GridPos) => void;
  readonly onUndoMove?: () => void;
  readonly onEndTurn?: () => void;
  readonly onRestart: () => void;
  readonly onToggleLocale: () => void;
}

export function renderGame(
  container: HTMLElement,
  state: GameState,
  options: UiRenderOptions
): void {
  const { locale } = options;
  const t = getMessages(locale);
  const reachable = getReachableTiles(state);
  const attackable = getAttackableTargets(state);
  const strikeTargets = getLockedStrikeTargets(state);
  const livingCores = state.cores.filter((c) => c.hp > 0).length;

  const cellsHtml: string[] = [];

  for (let y = 0; y < state.height; y += 1) {
    for (let x = 0; x < state.width; x += 1) {
      const pos: GridPos = { x, y };
      const tile = state.tiles[y]?.[x] ?? 'floor';
      const isPlayer = state.player.hp > 0 && posEquals(state.player.pos, pos);
      const core = state.cores.find((c) => c.hp > 0 && posEquals(c.pos, pos));
      const enemy = state.enemies.find((e) => e.hp > 0 && posEquals(e.pos, pos));
      const isReachable = reachable.some((p) => posEquals(p, pos));
      const isAttackable = attackable.some((e) => posEquals(e.pos, pos));
      const strikeInfo = strikeTargets.get(posKey(pos));
      const isTargeted = Boolean(strikeInfo);
      const isFriendlyFireCell = Boolean(strikeInfo?.friendlyFire);

      let cellClass = 'cell';
      if (tile === 'wall') cellClass += ' cell-wall';
      if (tile === 'pit') cellClass += ' cell-pit';
      if (isPlayer) cellClass += ' cell-player';
      if (core) cellClass += ' cell-core';
      if (enemy) cellClass += ' cell-enemy';
      if (isReachable) cellClass += ' cell-reachable';
      if (isAttackable) cellClass += ' cell-attackable';
      if (isTargeted) cellClass += ' cell-targeted';
      if (isFriendlyFireCell) cellClass += ' cell-friendly-fire';

      let roleTagHtml = '';
      let centerHtml = '';
      let footerHtml = '';

      if (tile === 'wall') {
        roleTagHtml = `<span class="cell-tag cell-tag-wall">${t.entities.wall}</span>`;
        centerHtml = wallIcon();
      } else if (tile === 'pit') {
        roleTagHtml = `<span class="cell-tag cell-tag-pit">${t.entities.pit}</span>`;
        centerHtml = pitIcon();
      } else if (isPlayer) {
        roleTagHtml = `<span class="cell-tag cell-tag-player">${t.entities.player}</span>`;
        centerHtml = mechIcon();
        footerHtml = renderHpBar(state.player.hp, state.player.maxHp, 'player');
      } else if (core) {
        roleTagHtml = `<span class="cell-tag cell-tag-core">${t.entities.core}</span>`;
        centerHtml = coreIcon();
        footerHtml = renderHpBar(core.hp, core.maxHp, 'core');
      } else if (enemy) {
        roleTagHtml = `<span class="cell-tag cell-tag-enemy">${formatEnemyBadge(enemy.id, locale)}</span>`;
        centerHtml = droneIcon();
        footerHtml = renderHpBar(enemy.hp, enemy.maxHp, 'enemy');
      } else if (isReachable) {
        centerHtml = `<span class="reachable-diamond" aria-hidden="true"></span>`;
      }

      const stateTag = isAttackable
        ? 'attackable'
        : isReachable
          ? 'reachable'
          : tile === 'wall'
            ? 'wall'
            : tile === 'pit'
              ? 'pit'
              : 'idle';

      cellsHtml.push(`
        <button
          type="button"
          class="${cellClass}"
          data-cell="${x}-${y}"
          data-x="${x}"
          data-y="${y}"
          data-state="${stateTag}"
          ${isTargeted ? 'data-targeted="true"' : ''}
          ${isFriendlyFireCell ? 'data-friendly-fire="true"' : ''}
          aria-label="${t.cellAria(x, y)}"
        >
          <span class="cell-coord">${x},${y}</span>
          ${roleTagHtml}
          <div class="cell-visual">${centerHtml}</div>
          ${footerHtml}
        </button>
      `);
    }
  }

  const phaseText = t.phases[state.phase];

  let bannerHtml = '';
  if (state.phase === 'victory') {
    bannerHtml = `<div class="banner banner-victory" data-testid="status-banner">${t.banners.victory}</div>`;
  } else if (state.phase === 'defeat') {
    bannerHtml = `<div class="banner banner-defeat" data-testid="status-banner">${t.banners.defeat}</div>`;
  } else if (options.feedbackError) {
    bannerHtml = `<div class="banner banner-feedback" data-testid="feedback-banner">${t.banners.blockedPrefix}${formatActionError(options.feedbackError, locale)}</div>`;
  }

  const logItemsHtml = [...state.log]
    .reverse()
    .slice(0, 14)
    .map((event) => {
      const formatted = formatTurnEvent(event, locale);
      return `<li class="log-${formatted.kind}">${formatted.text}</li>`;
    })
    .join('');

  const undoMoveDisabled = !options.onUndoMove || !canUndoMove(state);
  const endTurnDisabled = !options.onEndTurn || state.phase !== 'player_turn';
  const intentOverlayHtml = renderIntentOverlay(state, locale);

  container.innerHTML = `
    <main class="game-shell" data-locale="${locale}">
      <header class="header-bar">
        <div class="brand">
          <div class="brand-mark" aria-hidden="true">NP</div>
          <div class="brand-text">
            <h1>${t.brandTitle}</h1>
            <span class="subtitle">${t.brandSubtitle}</span>
          </div>
        </div>
        <div class="hud-pills">
          <span class="pill" data-testid="hud-seed">${t.seedLabel} <strong>${state.seed}</strong></span>
          <span class="pill" data-testid="hud-turn">${t.turnLabel} <strong>${state.turn}</strong></span>
          <span class="pill pill-phase-${state.phase}" data-testid="hud-phase">${t.phaseLabel} <strong>${phaseText}</strong></span>
          <button
            type="button"
            class="pill lang-toggle"
            data-testid="btn-lang-toggle"
            aria-label="Toggle language"
          >
            ${t.langToggleLabel}
          </button>
        </div>
      </header>

      <section class="board-panel">
        ${bannerHtml}
        <div class="board-frame">
          <span class="frame-corner corner-tl" aria-hidden="true"></span>
          <span class="frame-corner corner-tr" aria-hidden="true"></span>
          <span class="frame-corner corner-bl" aria-hidden="true"></span>
          <span class="frame-corner corner-br" aria-hidden="true"></span>
          <div class="grid-stage">
            <div class="grid-board" data-testid="grid-board">
              ${cellsHtml.join('')}
            </div>
            ${intentOverlayHtml}
          </div>
        </div>
        <div class="legend">
          <span class="legend-item"><span class="legend-dot legend-dot-cyan"></span>${t.legend.reachable}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-magenta"></span>${t.legend.attackable}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-emerald"></span>${t.legend.core}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-amber"></span>${t.entities.wall}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-purple"></span>${t.entities.pit}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-laser"></span>${t.legend.intentLaser}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-gold"></span>${t.legend.friendlyFire}</span>
        </div>
      </section>

      <aside class="side-panel">
        <div class="side-section">
          <h2>${t.telemetryTitle}</h2>
          <div class="status-grid">
            <div class="stat-card stat-card-cyan">
              <span class="stat-label">${t.stats.mechHp}</span>
              <span class="stat-value" data-testid="hud-player-hp">${state.player.hp}/${state.player.maxHp}</span>
            </div>
            <div class="stat-card stat-card-emerald">
              <span class="stat-label">${t.stats.coresAlive}</span>
              <span class="stat-value" data-testid="hud-cores-alive">${livingCores}/${state.cores.length}</span>
            </div>
            <div class="stat-card ${state.hasMoved ? 'stat-card-used' : 'stat-card-ready'}">
              <span class="stat-label">${t.stats.move}</span>
              <span class="stat-value" data-testid="hud-move-status">${state.hasMoved ? t.stats.used : t.stats.ready}</span>
            </div>
            <div class="stat-card ${state.hasAttacked ? 'stat-card-used' : 'stat-card-ready'}">
              <span class="stat-label">${t.stats.pulseStrike}</span>
              <span class="stat-value" data-testid="hud-attack-status">${state.hasAttacked ? t.stats.used : t.stats.ready}</span>
            </div>
          </div>
        </div>

        <div class="side-section">
          <h2>${t.commandsTitle}</h2>
          <div class="controls controls-tactical">
            <button
              type="button"
              class="btn btn-undo"
              data-testid="btn-undo-move"
              ${undoMoveDisabled ? 'disabled' : ''}
            >
              ${t.undoMoveBtn}
            </button>
            <button
              type="button"
              class="btn btn-primary"
              data-testid="btn-end-turn"
              ${endTurnDisabled ? 'disabled' : ''}
            >
              ${t.endTurnBtn}
            </button>
            <button
              type="button"
              class="btn btn-secondary"
              data-testid="btn-restart"
            >
              ${t.restartBtn}
            </button>
          </div>
        </div>

        <div class="side-section">
          <h2>${t.combatLogTitle}</h2>
          <ul class="combat-log" data-testid="combat-log">
            ${logItemsHtml}
          </ul>
        </div>
      </aside>
    </main>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-cell]').forEach((button) => {
    button.addEventListener('click', () => {
      const x = Number(button.dataset.x);
      const y = Number(button.dataset.y);
      options.onCellClick({ x, y });
    });
  });

  const undoMoveBtn = container.querySelector<HTMLButtonElement>('[data-testid="btn-undo-move"]');
  if (undoMoveBtn && options.onUndoMove) {
    undoMoveBtn.addEventListener('click', options.onUndoMove);
  }

  const endTurnBtn = container.querySelector<HTMLButtonElement>('[data-testid="btn-end-turn"]');
  if (endTurnBtn && options.onEndTurn) {
    endTurnBtn.addEventListener('click', options.onEndTurn);
  }

  const restartBtn = container.querySelector<HTMLButtonElement>('[data-testid="btn-restart"]');
  if (restartBtn) {
    restartBtn.addEventListener('click', options.onRestart);
  }

  const langBtn = container.querySelector<HTMLButtonElement>('[data-testid="btn-lang-toggle"]');
  if (langBtn) {
    langBtn.addEventListener('click', options.onToggleLocale);
  }
}
