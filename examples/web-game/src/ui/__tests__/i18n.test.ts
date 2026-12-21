import { describe, expect, it } from 'vitest';
import {
  ALL_UPGRADE_IDS,
  type ActionErrorCode,
  type TurnEvent
} from '../../engine/index.ts';
import {
  DEFAULT_LOCALE,
  PUBLIC_REPO_CLONE_CMD,
  PUBLIC_REPO_URL,
  formatActionError,
  formatEnemyBadge,
  formatTurnEvent,
  getMessages,
  getUpgradeCopy,
  parseLocale,
  type Locale
} from '../i18n.ts';

const ALL_ERROR_CODES: readonly ActionErrorCode[] = [
  'GAME_OVER',
  'NOT_PLAYER_TURN',
  'ALREADY_MOVED',
  'ALREADY_ATTACKED',
  'OUT_OF_BOUNDS',
  'TILE_BLOCKED',
  'OUT_OF_RANGE',
  'INVALID_TARGET',
  'NOTHING_TO_UNDO',
  'CANNOT_UNDO_AFTER_ATTACK',
  'UPGRADE_PENDING',
  'INVALID_UPGRADE',
  'SKILL_LOCKED'
];

const SAMPLE_EVENTS: readonly TurnEvent[] = [
  { type: 'turn_start', turn: 1 },
  { type: 'player_move', from: { x: 2, y: 3 }, to: { x: 1, y: 2 } },
  { type: 'player_move_undo', from: { x: 1, y: 2 }, to: { x: 2, y: 3 } },
  {
    type: 'player_attack',
    targetId: 'drone-1',
    targetPos: { x: 0, y: 2 },
    damage: 1,
    remainingHp: 1,
    destroyed: false
  },
  {
    type: 'player_attack',
    targetId: 'drone-1',
    targetPos: { x: 0, y: 2 },
    damage: 1,
    remainingHp: 0,
    destroyed: true
  },
  {
    type: 'push_resolved',
    enemyId: 'drone-1',
    from: { x: 2, y: 2 },
    to: { x: 2, y: 1 }
  },
  {
    type: 'pit_kill',
    enemyId: 'drone-1',
    pitPos: { x: 2, y: 1 }
  },
  {
    type: 'collision_damage',
    enemyId: 'drone-1',
    enemyPos: { x: 2, y: 2 },
    bumpedType: 'wall',
    bumpedPos: { x: 2, y: 1 },
    damage: 1,
    enemyRemainingHp: 0,
    enemyDestroyed: true
  },
  { type: 'enemy_move', enemyId: 'drone-2', from: { x: 4, y: 1 }, to: { x: 4, y: 0 } },
  {
    type: 'enemy_attack',
    enemyId: 'drone-1',
    targetType: 'player',
    targetId: 'vanguard',
    targetPos: { x: 1, y: 2 },
    damage: 1,
    remainingHp: 3,
    destroyed: false
  },
  {
    type: 'enemy_attack',
    enemyId: 'drone-1',
    targetType: 'core',
    targetId: 'core-1',
    targetPos: { x: 1, y: 4 },
    damage: 1,
    remainingHp: 0,
    destroyed: true
  },
  {
    type: 'enemy_attack',
    enemyId: 'drone-1',
    targetType: 'enemy',
    targetId: 'drone-2',
    targetPos: { x: 2, y: 3 },
    damage: 1,
    remainingHp: 0,
    destroyed: true,
    friendlyFire: true
  },
  {
    type: 'enemy_attack_miss',
    enemyId: 'drone-1',
    targetPos: { x: 2, y: 3 }
  },
  { type: 'game_over', outcome: 'victory', reason: 'All invading Drones neutralized.' },
  { type: 'game_over', outcome: 'defeat', reason: 'All Core Nodes destroyed.' }
];

describe('UI i18n — Bilingual zh/en Support', () => {
  it('parses locale query values safely and defaults to zh', () => {
    expect(DEFAULT_LOCALE).toBe('zh');
    expect(parseLocale(undefined)).toBe('zh');
    expect(parseLocale(null)).toBe('zh');
    expect(parseLocale('')).toBe('zh');
    expect(parseLocale('fr')).toBe('zh');
    expect(parseLocale('zh')).toBe('zh');
    expect(parseLocale('zh-CN')).toBe('zh');
    expect(parseLocale('en')).toBe('en');
    expect(parseLocale('EN-us')).toBe('en');
  });

  it('provides distinct, non-empty UI message dictionaries for zh and en', () => {
    const zh = getMessages('zh');
    const en = getMessages('en');

    expect(zh.brandTitle).toContain('霓虹协议');
    expect(en.brandTitle).toBe('Neon Protocol');
    expect(zh.brandSubtitle).toContain('v1.0');
    expect(en.brandSubtitle).toContain('v1.0');
    expect(zh.undoMoveBtn).not.toBe(en.undoMoveBtn);
    expect(zh.endTurnBtn).not.toBe(en.endTurnBtn);
    expect(zh.restartBtn).not.toBe(en.restartBtn);
    expect(zh.entities.player).not.toBe(en.entities.player);
    expect(zh.cellAria(1, 2)).toContain('1,2');
    expect(en.cellAria(1, 2)).toContain('1,2');

    for (const id of ALL_UPGRADE_IDS) {
      const zhCard = getUpgradeCopy(id, 'zh');
      const enCard = getUpgradeCopy(id, 'en');
      expect(zhCard.title.length).toBeGreaterThan(0);
      expect(enCard.title.length).toBeGreaterThan(0);
      expect(zhCard.description.length).toBeGreaterThan(0);
      expect(enCard.description.length).toBeGreaterThan(0);
      expect(zhCard.title).not.toBe(enCard.title);
    }

    expect(formatEnemyBadge('w5-boss-1', 'zh', 'boss')).toContain('主脑');
    expect(formatEnemyBadge('w2-sniper-1', 'en', 'sniper')).toContain('SNIP');

    expect(PUBLIC_REPO_URL).toBe('https://github.com/bluej-agents/bluej-harness');
    expect(PUBLIC_REPO_CLONE_CMD).toBe('git clone https://github.com/bluej-agents/bluej-harness.git');
    expect(zh.repoFooter.label.length).toBeGreaterThan(0);
    expect(en.repoFooter.label.length).toBeGreaterThan(0);
    expect(zh.repoFooter.label).not.toBe(en.repoFooter.label);
    expect(zh.repoFooter.copyBtn).not.toBe(en.repoFooter.copyBtn);
    expect(zh.repoFooter.copiedBtn).not.toBe(en.repoFooter.copiedBtn);
    expect(zh.repoFooter.copyAria.length).toBeGreaterThan(0);
    expect(en.repoFooter.copyAria.length).toBeGreaterThan(0);
  });

  it('formats every ActionErrorCode cleanly in both zh and en', () => {
    for (const locale of ['zh', 'en'] as const) {
      for (const code of ALL_ERROR_CODES) {
        const text = formatActionError(code, locale);
        expect(text.length).toBeGreaterThan(0);
      }
    }
    expect(formatActionError('TILE_BLOCKED', 'zh')).not.toBe(
      formatActionError('TILE_BLOCKED', 'en')
    );
  });

  it('formats every TurnEvent variant with accurate kind and localized text', () => {
    const locales: readonly Locale[] = ['zh', 'en'];
    for (const locale of locales) {
      for (const event of SAMPLE_EVENTS) {
        const formatted = formatTurnEvent(event, locale);
        expect(formatted.text.length).toBeGreaterThan(0);
        expect(['player', 'enemy', 'system']).toContain(formatted.kind);
      }
    }

    const zhMove = formatTurnEvent(SAMPLE_EVENTS[1]!, 'zh');
    const enMove = formatTurnEvent(SAMPLE_EVENTS[1]!, 'en');
    expect(zhMove.kind).toBe('player');
    expect(zhMove.text).toContain('(2,3) -> (1,2)');
    expect(enMove.text).toContain('(2,3) -> (1,2)');
    expect(zhMove.text).not.toBe(enMove.text);
  });
});
