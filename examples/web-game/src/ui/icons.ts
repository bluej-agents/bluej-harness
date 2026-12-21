import type { EnemyKind } from '../engine/index.ts';

export type EntityVisualVariant = 'player' | 'enemy' | 'core' | 'boss';

export function mechIcon(): string {
  return `<svg class="entity-svg entity-svg-player" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M24 5L29 10V15H19V10L24 5Z" stroke="currentColor" stroke-width="2" fill="rgba(34,211,238,0.18)"/>
    <path d="M11 16L17 14H31L37 16L35 28L31 32H17L13 28L11 16Z" stroke="currentColor" stroke-width="2.2" fill="rgba(34,211,238,0.14)"/>
    <path d="M7 18L11 16L12 27L8 29L7 18Z" stroke="currentColor" stroke-width="1.8" fill="rgba(34,211,238,0.22)"/>
    <path d="M41 18L37 16L36 27L40 29L41 18Z" stroke="currentColor" stroke-width="1.8" fill="rgba(34,211,238,0.22)"/>
    <polygon points="24,18 29,23 24,28 19,23" fill="#67e8f9" stroke="#ecfeff" stroke-width="1.2"/>
    <path d="M17 32L15 41H20L22 34H26L28 41H33L31 32" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="rgba(34,211,238,0.12)"/>
    <line x1="24" y1="5" x2="24" y2="11" stroke="#67e8f9" stroke-width="1.8"/>
  </svg>`;
}

export function droneIcon(): string {
  return `<svg class="entity-svg entity-svg-enemy" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <polygon points="24,7 34,15 31,29 24,35 17,29 14,15" stroke="currentColor" stroke-width="2.2" fill="rgba(244,63,94,0.16)"/>
    <polygon points="24,14 29,20 24,26 19,20" fill="#fb7185" stroke="#ffe4e6" stroke-width="1.2"/>
    <path d="M14 17L7 13L10 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M34 17L41 13L38 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M16 28L9 37L17 35" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M32 28L39 37L31 35" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="24" y1="35" x2="24" y2="42" stroke="#fb7185" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

export function sniperIcon(): string {
  return `<svg class="entity-svg entity-svg-sniper" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="24" cy="24" r="14" stroke="currentColor" stroke-width="2" stroke-dasharray="6 3" fill="rgba(249,115,22,0.14)"/>
    <polygon points="24,6 31,24 24,42 17,24" stroke="currentColor" stroke-width="2" fill="rgba(249,115,22,0.24)"/>
    <circle cx="24" cy="24" r="4.5" fill="#fdba74" stroke="#fff7ed" stroke-width="1.4"/>
    <line x1="6" y1="24" x2="15" y2="24" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <line x1="33" y1="24" x2="42" y2="24" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

export function bruteIcon(): string {
  return `<svg class="entity-svg entity-svg-brute" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <polygon points="14,7 34,7 42,16 42,32 34,41 14,41 6,32 6,16" stroke="currentColor" stroke-width="2.5" fill="rgba(225,29,72,0.22)"/>
    <rect x="14" y="15" width="20" height="18" rx="3" stroke="#fda4af" stroke-width="2" fill="rgba(159,18,57,0.4)"/>
    <line x1="17" y1="22" x2="31" y2="22" stroke="#ffe4e6" stroke-width="2.6" stroke-linecap="round"/>
    <line x1="19" y1="28" x2="29" y2="28" stroke="#fda4af" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

export function bossIcon(): string {
  return `<svg class="entity-svg entity-svg-boss" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <polygon points="24,4 38,11 43,25 36,41 12,41 5,25 10,11" stroke="currentColor" stroke-width="2.4" fill="rgba(251,191,36,0.18)"/>
    <polygon points="24,10 34,20 24,35 14,20" stroke="#fbbf24" stroke-width="2.2" fill="rgba(244,63,94,0.38)"/>
    <circle cx="24" cy="21" r="4.5" fill="#fef08a" stroke="#fffbeb" stroke-width="1.4"/>
    <path d="M13 11L18 16M35 11L30 16M15 37L24 32L33 37" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

export function enemyIconForKind(kind: EnemyKind): string {
  switch (kind) {
    case 'sniper':
      return sniperIcon();
    case 'brute':
      return bruteIcon();
    case 'boss':
      return bossIcon();
    default:
      return droneIcon();
  }
}

export function coreIcon(): string {
  return `<svg class="entity-svg entity-svg-core" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <polygon points="24,5 39,14 39,34 24,43 9,34 9,14" stroke="currentColor" stroke-width="2" fill="rgba(16,185,129,0.12)"/>
    <polygon points="24,11 33,24 24,37 15,24" stroke="#6ee7b7" stroke-width="2" fill="rgba(16,185,129,0.28)"/>
    <polygon points="24,17 28,24 24,31 20,24" fill="#a7f3d0"/>
    <circle cx="24" cy="5" r="2" fill="#34d399"/>
    <circle cx="24" cy="43" r="2" fill="#34d399"/>
    <circle cx="9" cy="14" r="1.8" fill="#34d399"/>
    <circle cx="39" cy="14" r="1.8" fill="#34d399"/>
    <circle cx="9" cy="34" r="1.8" fill="#34d399"/>
    <circle cx="39" cy="34" r="1.8" fill="#34d399"/>
  </svg>`;
}

export function wallIcon(): string {
  return `<svg class="entity-svg entity-svg-wall" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="9" y="9" width="30" height="30" rx="5" stroke="currentColor" stroke-width="2" fill="rgba(245,158,11,0.10)"/>
    <path d="M18 22V18C18 14.7 20.7 12 24 12C27.3 12 30 14.7 30 18V22" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    <rect x="15" y="22" width="18" height="13" rx="3" stroke="currentColor" stroke-width="2" fill="rgba(245,158,11,0.22)"/>
    <circle cx="24" cy="28" r="2.2" fill="#fde68a"/>
    <line x1="24" y1="30" x2="24" y2="33" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

export function pitIcon(): string {
  return `<svg class="entity-svg entity-svg-pit" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <polygon points="24,6 42,24 24,42 6,24" stroke="currentColor" stroke-width="2" fill="rgba(168,85,247,0.12)"/>
    <polygon points="24,13 35,24 24,35 13,24" stroke="#c084fc" stroke-width="1.8" stroke-dasharray="3 2" fill="rgba(15,6,30,0.75)"/>
    <circle cx="24" cy="24" r="4.5" fill="#090414" stroke="#e9d5ff" stroke-width="1.6"/>
  </svg>`;
}

export function renderHpBar(
  hp: number,
  maxHp: number,
  variant: EntityVisualVariant,
  shield: number = 0
): string {
  const safeMax = Math.max(1, Math.trunc(maxHp));
  const safeHp = Math.min(safeMax, Math.max(0, Math.trunc(hp)));
  const safeShield = Math.max(0, Math.trunc(shield));

  const segments: string[] = [];
  for (let i = 0; i < safeMax; i += 1) {
    const filled = i < safeHp;
    segments.push(
      `<span class="hp-seg ${filled ? 'hp-seg-filled' : 'hp-seg-empty'} hp-seg-${variant}"></span>`
    );
  }
  for (let s = 0; s < safeShield; s += 1) {
    segments.push('<span class="hp-seg hp-seg-filled hp-seg-shield"></span>');
  }

  return `<div class="hp-bar" aria-hidden="true">${segments.join('')}</div>`;
}
