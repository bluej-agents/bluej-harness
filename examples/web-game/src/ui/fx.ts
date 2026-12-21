import type { GridPos, TurnEvent } from '../engine/index.ts';
import type { Locale } from './i18n.ts';

export type FxVariant = 'damage' | 'crush' | 'void' | 'bait' | 'arc' | 'shield' | 'swap';

export interface CombatPopup {
  readonly pos: GridPos;
  readonly label: string;
  readonly variant: FxVariant;
}

export function shouldShakeBoard(events: readonly TurnEvent[]): boolean {
  return events.some(
    (e) =>
      e.type === 'collision_damage' ||
      e.type === 'pit_kill' ||
      e.type === 'arc_chain_damage' ||
      (e.type === 'enemy_attack' && (e.targetType === 'core' || e.targetType === 'player' || e.friendlyFire))
  );
}

export function extractEventPopups(
  events: readonly TurnEvent[],
  locale: Locale
): CombatPopup[] {
  const popups: CombatPopup[] = [];

  for (const event of events) {
    switch (event.type) {
      case 'player_attack':
        popups.push({
          pos: event.targetPos,
          label: `-${event.damage}`,
          variant: 'damage'
        });
        break;
      case 'pit_kill':
        popups.push({
          pos: event.pitPos,
          label: locale === 'zh' ? '深渊秒杀!' : 'VOID!',
          variant: 'void'
        });
        break;
      case 'collision_damage':
        popups.push({
          pos: event.enemyPos,
          label:
            event.bumpedType === 'pit_guard'
              ? locale === 'zh'
                ? `护盾过载 -${event.damage}`
                : `GUARD -${event.damage}`
              : locale === 'zh'
                ? `撞击 -${event.damage}`
                : `CRUSH -${event.damage}`,
          variant: 'crush'
        });
        break;
      case 'arc_chain_damage':
        popups.push({
          pos: event.targetPos,
          label: locale === 'zh' ? `电弧 -${event.damage}` : `ARC -${event.damage}`,
          variant: 'arc'
        });
        break;
      case 'phase_swap_resolved':
        popups.push({
          pos: event.enemyFrom,
          label: locale === 'zh' ? '瞬移!' : 'SWAP!',
          variant: 'swap'
        });
        break;
      case 'shield_absorbed':
        popups.push({
          pos: { x: 2, y: 2 },
          label: locale === 'zh' ? '护盾抵消' : 'SHIELD!',
          variant: 'shield'
        });
        break;
      case 'enemy_attack':
        if (event.friendlyFire) {
          popups.push({
            pos: event.targetPos,
            label: locale === 'zh' ? `借刀 -${event.damage}!` : `BAIT -${event.damage}!`,
            variant: 'bait'
          });
        } else {
          popups.push({
            pos: event.targetPos,
            label: `-${event.damage}`,
            variant: 'damage'
          });
        }
        break;
      default:
        break;
    }
  }

  return popups.slice(0, 6);
}

export function renderFxOverlay(popups: readonly CombatPopup[]): string {
  if (popups.length === 0) return '';
  const items = popups
    .map((p, idx) => {
      const leftPct = (p.pos.x * 20 + 10).toFixed(1);
      const topPct = Math.max(6, p.pos.y * 20 + 6 - (idx % 2) * 3).toFixed(1);
      return `<span class="fx-popup fx-popup-${p.variant}" style="left:${leftPct}%;top:${topPct}%;">${p.label}</span>`;
    })
    .join('');

  return `<div class="fx-overlay" aria-hidden="true">${items}</div>`;
}
