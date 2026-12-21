import { describe, expect, it } from 'vitest';
import {
  bossIcon,
  bruteIcon,
  coreIcon,
  droneIcon,
  enemyIconForKind,
  mechIcon,
  pitIcon,
  renderHpBar,
  sniperIcon,
  wallIcon
} from '../icons.ts';

describe('UI Icons & Segmented HP Bars', () => {
  it('renders valid inline SVG icons for all entity/tile types including Sniper, Brute, and Boss', () => {
    for (const svg of [
      mechIcon(),
      droneIcon(),
      sniperIcon(),
      bruteIcon(),
      bossIcon(),
      coreIcon(),
      wallIcon(),
      pitIcon()
    ]) {
      expect(svg.trim().startsWith('<svg')).toBe(true);
      expect(svg).toContain('viewBox="0 0 48 48"');
      expect(svg).toContain('aria-hidden="true"');
      expect(svg.trim().endsWith('</svg>')).toBe(true);
    }

    expect(enemyIconForKind('sniper')).toBe(sniperIcon());
    expect(enemyIconForKind('brute')).toBe(bruteIcon());
    expect(enemyIconForKind('boss')).toBe(bossIcon());
  });

  it('renders accurate filled and empty HP bar segments including boundary clamping', () => {
    const fullMech = renderHpBar(4, 4, 'player');
    expect((fullMech.match(/hp-seg-filled/g) ?? []).length).toBe(4);
    expect((fullMech.match(/hp-seg-empty/g) ?? []).length).toBe(0);

    const damagedDrone = renderHpBar(1, 2, 'enemy');
    expect((damagedDrone.match(/hp-seg-filled/g) ?? []).length).toBe(1);
    expect((damagedDrone.match(/hp-seg-empty/g) ?? []).length).toBe(1);

    const clampedZero = renderHpBar(-1, 2, 'core');
    expect((clampedZero.match(/hp-seg-filled/g) ?? []).length).toBe(0);
    expect((clampedZero.match(/hp-seg-empty/g) ?? []).length).toBe(2);
  });
});
