import {
  canUndoMove,
  computeTacticalScore,
  createEmptyStats,
  getAttackableTargets,
  getReachableTiles,
  posEquals,
  posKey,
  type ActionErrorCode,
  type GameState,
  type GridPos,
  type PlayerSkill,
  type UpgradeId
} from '../engine/index.ts';
import { renderFxOverlay, type CombatPopup } from './fx.ts';
import {
  PUBLIC_REPO_CLONE_CMD,
  PUBLIC_REPO_URL,
  formatActionError,
  formatEnemyBadge,
  formatTurnEvent,
  getMessages,
  getUpgradeCopy,
  type Locale
} from './i18n.ts';
import {
  coreIcon,
  enemyIconForKind,
  mechIcon,
  pitIcon,
  renderHpBar,
  wallIcon
} from './icons.ts';
import { getLockedStrikeTargets, renderIntentOverlay } from './intent-overlay.ts';

export interface UiRenderOptions {
  readonly locale: Locale;
  readonly muted?: boolean;
  readonly cloneCopied?: boolean;
  readonly feedbackError?: ActionErrorCode;
  readonly fxPopups?: readonly CombatPopup[];
  readonly shakeBoard?: boolean;
  readonly onCellClick: (pos: GridPos) => void;
  readonly onUndoMove?: () => void;
  readonly onEndTurn?: () => void;
  readonly onSelectUpgrade?: (id: UpgradeId) => void;
  readonly onSelectSkill?: (skill: PlayerSkill) => void;
  readonly onToggleAudio?: () => void;
  readonly onCopyClone?: () => void;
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
  const wave = state.wave ?? 1;
  const maxWaves = state.maxWaves ?? 5;
  const activeSkill: PlayerSkill = state.activeSkill ?? 'pulse_push';
  const unlockedUpgrades = state.unlockedUpgrades ?? [];
  const hasPhaseSwap = unlockedUpgrades.includes('phase_swap');
  const playerShield = state.player.shield ?? 0;
  const muted = Boolean(options.muted);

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
      if (enemy) {
        cellClass += ` cell-enemy cell-enemy-${enemy.kind}`;
      }
      if (isReachable) cellClass += ' cell-reachable';
      if (isAttackable) {
        cellClass += activeSkill === 'phase_swap' ? ' cell-swappable' : ' cell-attackable';
      }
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
        footerHtml = renderHpBar(state.player.hp, state.player.maxHp, 'player', playerShield);
      } else if (core) {
        roleTagHtml = `<span class="cell-tag cell-tag-core">${t.entities.core}</span>`;
        centerHtml = coreIcon();
        footerHtml = renderHpBar(core.hp, core.maxHp, 'core');
      } else if (enemy) {
        const tagClass =
          enemy.kind === 'boss'
            ? 'cell-tag-boss'
            : enemy.kind === 'sniper'
              ? 'cell-tag-sniper'
              : enemy.kind === 'brute'
                ? 'cell-tag-brute'
                : 'cell-tag-enemy';
        roleTagHtml = `<span class="cell-tag ${tagClass}">${formatEnemyBadge(enemy.id, locale, enemy.kind)}</span>`;
        centerHtml = enemyIconForKind(enemy.kind);
        footerHtml = renderHpBar(
          enemy.hp,
          enemy.maxHp,
          enemy.kind === 'boss' ? 'boss' : 'enemy'
        );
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

      const ariaParts: string[] = [t.cellAria(x, y)];
      if (tile === 'wall') ariaParts.push(t.entities.wall);
      else if (tile === 'pit') ariaParts.push(t.entities.pit);
      else if (isPlayer) {
        ariaParts.push(
          `${t.entities.player} HP ${state.player.hp}/${state.player.maxHp}${playerShield > 0 ? ` ${t.stats.shield} ${playerShield}` : ''}`
        );
      } else if (core) {
        ariaParts.push(`${t.entities.core} HP ${core.hp}/${core.maxHp}`);
      } else if (enemy) {
        ariaParts.push(`${formatEnemyBadge(enemy.id, locale, enemy.kind)} HP ${enemy.hp}/${enemy.maxHp}`);
      }
      if (isReachable) ariaParts.push(t.legend.reachable);
      if (isAttackable) {
        ariaParts.push(activeSkill === 'phase_swap' ? t.skills.phaseSwap : t.legend.attackable);
      }
      if (isFriendlyFireCell) ariaParts.push(t.legend.friendlyFire);
      else if (isTargeted) ariaParts.push(t.legend.intentLaser);

      cellsHtml.push(`
        <button
          type="button"
          class="${cellClass}"
          data-cell="${x}-${y}"
          data-x="${x}"
          data-y="${y}"
          data-state="${stateTag}"
          ${enemy ? `data-enemy-kind="${enemy.kind}"` : ''}
          ${isTargeted ? 'data-targeted="true"' : ''}
          ${isFriendlyFireCell ? 'data-friendly-fire="true"' : ''}
          aria-label="${ariaParts.join(', ')}"
        >
          <span class="cell-coord" aria-hidden="true">${x},${y}</span>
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
    bannerHtml = `<div class="banner banner-victory" role="status" aria-live="polite" data-testid="status-banner">${t.banners.victory}</div>`;
  } else if (state.phase === 'defeat') {
    bannerHtml = `<div class="banner banner-defeat" role="status" aria-live="polite" data-testid="status-banner">${t.banners.defeat}</div>`;
  } else if (options.feedbackError) {
    bannerHtml = `<div class="banner banner-feedback" role="alert" data-testid="feedback-banner">${t.banners.blockedPrefix}${formatActionError(options.feedbackError, locale)}</div>`;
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
  const fxOverlayHtml = renderFxOverlay(options.fxPopups ?? []);

  const skillSwitcherHtml = hasPhaseSwap
    ? `
      <div class="side-section">
        <h2>${t.skills.activeSkillTitle}</h2>
        <div class="skill-switcher" role="group" aria-label="${t.skills.activeSkillTitle}">
          <button
            type="button"
            class="btn btn-skill ${activeSkill === 'pulse_push' ? 'btn-skill-active' : ''}"
            data-testid="btn-skill-pulse"
            data-skill="pulse_push"
            aria-pressed="${activeSkill === 'pulse_push'}"
          >
            ${t.skills.pulsePush}
          </button>
          <button
            type="button"
            class="btn btn-skill ${activeSkill === 'phase_swap' ? 'btn-skill-active' : ''}"
            data-testid="btn-skill-swap"
            data-skill="phase_swap"
            aria-pressed="${activeSkill === 'phase_swap'}"
          >
            ${t.skills.phaseSwap}
          </button>
        </div>
      </div>
    `
    : '';

  const installedChipsHtml =
    unlockedUpgrades.length > 0
      ? unlockedUpgrades
          .map((id) => {
            const copy = getUpgradeCopy(id, locale);
            return `<span class="module-chip" data-installed-upgrade="${id}">${copy.title}</span>`;
          })
          .join('')
      : `<span class="module-empty">${t.noUpgradesYet}</span>`;

  let modalHtml = '';
  if (state.phase === 'upgrade_select' && (state.upgradeChoices?.length ?? 0) > 0) {
    const cardsHtml = (state.upgradeChoices ?? [])
      .map((id) => {
        const copy = getUpgradeCopy(id, locale);
        return `
          <button
            type="button"
            class="upgrade-card"
            data-testid="upgrade-card-${id}"
            data-upgrade-id="${id}"
          >
            <span class="upgrade-tag">${copy.tag}</span>
            <strong class="upgrade-title">${copy.title}</strong>
            <p class="upgrade-desc">${copy.description}</p>
            <span class="upgrade-cta">${t.upgradeModal.selectBtn}</span>
          </button>
        `;
      })
      .join('');

    modalHtml = `
      <div class="modal-backdrop" data-testid="upgrade-modal" role="dialog" aria-modal="true" aria-labelledby="upgrade-modal-title">
        <div class="modal-card modal-upgrade">
          <h2 id="upgrade-modal-title">${t.upgradeModal.title}</h2>
          <p class="modal-subtitle">${t.upgradeModal.subtitle}</p>
          <div class="upgrade-grid">
            ${cardsHtml}
          </div>
        </div>
      </div>
    `;
  } else if (state.phase === 'victory' || state.phase === 'defeat') {
    const stats = state.stats ?? createEmptyStats();
    const { score, rank } = computeTacticalScore(stats, state);
    const isWin = state.phase === 'victory';
    modalHtml = `
      <section class="summary-card ${isWin ? 'summary-victory' : 'summary-defeat'}" data-testid="run-summary-card">
        <div class="summary-header">
          <div>
            <h2>${isWin ? t.summaryModal.victoryTitle : t.summaryModal.defeatTitle}</h2>
            <span class="summary-score-line">${t.summaryModal.scoreLabel}: <strong data-testid="summary-score">${score}</strong></span>
          </div>
          <div class="rank-badge rank-${rank}" data-testid="summary-rank" aria-label="${t.summaryModal.rankLabel} ${rank}">${rank}</div>
        </div>
        <div class="summary-metrics">
          <div class="summary-metric"><span>${t.summaryModal.killsLabel}</span><strong>${stats.kills}</strong></div>
          <div class="summary-metric"><span>${t.summaryModal.pitKillsLabel}</span><strong>${stats.pitKills}</strong></div>
          <div class="summary-metric"><span>${t.summaryModal.baitKillsLabel}</span><strong>${stats.friendlyFireKills}</strong></div>
          <div class="summary-metric"><span>${t.summaryModal.flawlessLabel}</span><strong>${stats.flawlessWaves}/${maxWaves}</strong></div>
        </div>
        <button type="button" class="btn btn-primary summary-restart" data-testid="btn-summary-restart">
          ${t.summaryModal.playAgainBtn}
        </button>
      </section>
    `;
  }

  const shieldSuffix =
    playerShield > 0 ? ` <span class="shield-badge" data-testid="hud-player-shield">+${playerShield}</span>` : '';

  const isUpgradeModalOpen =
    state.phase === 'upgrade_select' && (state.upgradeChoices?.length ?? 0) > 0;
  const langToggleAria = locale === 'zh' ? '切换为英文' : 'Switch to Chinese';

  container.innerHTML = `
    <div class="game-shell" data-locale="${locale}" ${isUpgradeModalOpen ? 'inert aria-hidden="true"' : ''}>
      <header class="header-bar">
        <div class="brand">
          <div class="brand-mark" aria-hidden="true">NP</div>
          <div class="brand-text">
            <h1>${t.brandTitle}</h1>
            <span class="subtitle">${t.brandSubtitle}</span>
          </div>
        </div>
        <div class="hud-pills">
          <span class="pill pill-wave" data-testid="hud-wave">${t.waveLabel} <strong>${wave}/${maxWaves}</strong></span>
          <span class="pill" data-testid="hud-seed">${t.seedLabel} <strong>${state.seed}</strong></span>
          <span class="pill" data-testid="hud-turn">${t.turnLabel} <strong>${state.turn}</strong></span>
          <span class="pill pill-phase-${state.phase}" data-testid="hud-phase" data-phase="${state.phase}">${t.phaseLabel} <strong>${phaseText}</strong></span>
          <button
            type="button"
            class="pill audio-toggle ${muted ? 'audio-muted' : ''}"
            data-testid="btn-audio-toggle"
            aria-pressed="${muted}"
            aria-label="${t.audio.ariaLabel}"
          >
            ${muted ? t.audio.off : t.audio.on}
          </button>
          <button
            type="button"
            class="pill lang-toggle"
            data-testid="btn-lang-toggle"
            aria-label="${langToggleAria}"
          >
            ${t.langToggleLabel}
          </button>
        </div>
      </header>

      <main class="board-panel">
        ${bannerHtml}
        <div class="board-frame ${options.shakeBoard ? 'board-shake' : ''}">
          <span class="frame-corner corner-tl" aria-hidden="true"></span>
          <span class="frame-corner corner-tr" aria-hidden="true"></span>
          <span class="frame-corner corner-bl" aria-hidden="true"></span>
          <span class="frame-corner corner-br" aria-hidden="true"></span>
          <div class="grid-stage">
            <div class="grid-board" data-testid="grid-board">
              ${cellsHtml.join('')}
            </div>
            ${intentOverlayHtml}
            ${fxOverlayHtml}
          </div>
        </div>
        ${state.phase === 'victory' || state.phase === 'defeat' ? modalHtml : ''}
        <div class="legend">
          <span class="legend-item"><span class="legend-dot legend-dot-cyan"></span>${t.legend.reachable}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-magenta"></span>${t.legend.attackable}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-emerald"></span>${t.legend.core}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-amber"></span>${t.entities.wall}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-purple"></span>${t.entities.pit}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-laser"></span>${t.legend.intentLaser}</span>
          <span class="legend-item"><span class="legend-dot legend-dot-gold"></span>${t.legend.friendlyFire}</span>
        </div>
      </main>

      <aside class="side-panel">
        <div class="side-section">
          <h2>${t.telemetryTitle}</h2>
          <div class="status-grid">
            <div class="stat-card stat-card-cyan">
              <span class="stat-label">${t.stats.mechHp}</span>
              <span class="stat-value" data-testid="hud-player-hp">${state.player.hp}/${state.player.maxHp}${shieldSuffix}</span>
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

        ${skillSwitcherHtml}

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
          <h2>${t.installedUpgradesTitle}</h2>
          <div class="module-list" data-testid="installed-modules">
            ${installedChipsHtml}
          </div>
        </div>

        <div class="side-section">
          <h2>${t.combatLogTitle}</h2>
          <ul class="combat-log" data-testid="combat-log">
            ${logItemsHtml}
          </ul>
        </div>
      </aside>

      <footer class="repo-footer" data-testid="repo-footer">
        <div class="repo-meta">
          <span class="repo-label">${t.repoFooter.label}</span>
          <a
            class="repo-link"
            href="${PUBLIC_REPO_URL}"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="repo-link"
          >bluej-agents/bluej-harness ↗</a>
        </div>
        <div class="repo-clone-box">
          <code class="repo-clone-cmd" data-testid="repo-clone-cmd">${PUBLIC_REPO_CLONE_CMD}</code>
          <button
            type="button"
            class="btn-copy-clone ${options.cloneCopied ? 'btn-copy-copied' : ''}"
            data-testid="btn-copy-clone"
            aria-label="${t.repoFooter.copyAria}"
          >
            ${options.cloneCopied ? t.repoFooter.copiedBtn : t.repoFooter.copyBtn}
          </button>
        </div>
      </footer>
    </div>
    ${isUpgradeModalOpen ? modalHtml : ''}
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-cell]').forEach((button) => {
    button.addEventListener('click', () => {
      const x = Number(button.dataset.x);
      const y = Number(button.dataset.y);
      options.onCellClick({ x, y });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-upgrade-id]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.upgradeId as UpgradeId | undefined;
      if (id && options.onSelectUpgrade) {
        options.onSelectUpgrade(id);
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-skill]').forEach((button) => {
    button.addEventListener('click', () => {
      const skill = button.dataset.skill as PlayerSkill | undefined;
      if (skill && options.onSelectSkill) {
        options.onSelectSkill(skill);
      }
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

  const summaryRestartBtn = container.querySelector<HTMLButtonElement>('[data-testid="btn-summary-restart"]');
  if (summaryRestartBtn) {
    summaryRestartBtn.addEventListener('click', options.onRestart);
  }

  const audioBtn = container.querySelector<HTMLButtonElement>('[data-testid="btn-audio-toggle"]');
  if (audioBtn && options.onToggleAudio) {
    audioBtn.addEventListener('click', options.onToggleAudio);
  }

  const langBtn = container.querySelector<HTMLButtonElement>('[data-testid="btn-lang-toggle"]');
  if (langBtn) {
    langBtn.addEventListener('click', options.onToggleLocale);
  }

  const copyCloneBtn = container.querySelector<HTMLButtonElement>('[data-testid="btn-copy-clone"]');
  if (copyCloneBtn && options.onCopyClone) {
    copyCloneBtn.addEventListener('click', options.onCopyClone);
  }

  // Move keyboard focus into the modal dialog and trap Tab cycling while open
  if (isUpgradeModalOpen) {
    const dialog = container.querySelector<HTMLElement>('[data-testid="upgrade-modal"]');
    const cards = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-upgrade-id]')
    );
    if (cards[0]) {
      cards[0].focus();
    }
    if (dialog && cards.length > 0) {
      dialog.addEventListener('keydown', (event: KeyboardEvent) => {
        if (event.key !== 'Tab') return;
        const first = cards[0]!;
        const last = cards[cards.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      });
    }
  }
}
