import { createRng } from './rng.ts';
import type {
  CoreNode,
  GameState,
  PlayerUnit,
  RunStats,
  TacticalScore,
  UpgradeId
} from './types.ts';

export const ALL_UPGRADE_IDS: readonly UpgradeId[] = [
  'kinetic_boost',
  'arc_chain',
  'phase_swap',
  'aegis_shield',
  'core_patch',
  'overclock_thrusters'
];

export function isUpgradeEligible(
  id: UpgradeId,
  unlocked: readonly UpgradeId[],
  player: PlayerUnit
): boolean {
  if (id === 'kinetic_boost') {
    return (player.pushDistance ?? 1) < 2;
  }
  if (id === 'arc_chain') {
    return !unlocked.includes('arc_chain');
  }
  if (id === 'phase_swap') {
    return !unlocked.includes('phase_swap');
  }
  if (id === 'aegis_shield') {
    return (player.maxShield ?? 0) < 2;
  }
  if (id === 'overclock_thrusters') {
    return player.moveRange < 3;
  }
  return true; // core_patch is always eligible
}

export function drawUpgradeChoices(
  seed: number,
  wave: number,
  unlocked: readonly UpgradeId[],
  player: PlayerUnit
): UpgradeId[] {
  const rng = createRng(seed + wave * 31337);
  const eligible = ALL_UPGRADE_IDS.filter((id) => isUpgradeEligible(id, unlocked, player));
  const shuffle = (arr: readonly UpgradeId[]) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i]!;
      copy[i] = copy[j]!;
      copy[j] = tmp;
    }
    return copy;
  };

  if (eligible.length >= 3) {
    return shuffle(eligible).slice(0, 3);
  }
  const rest = shuffle(ALL_UPGRADE_IDS.filter((id) => !eligible.includes(id)));
  return [...shuffle(eligible), ...rest].slice(0, 3);
}

export function applyUpgradeToEntities(
  upgradeId: UpgradeId,
  player: PlayerUnit,
  cores: readonly CoreNode[]
): { player: PlayerUnit; cores: CoreNode[] } {
  let nextPlayer: PlayerUnit = { ...player };
  let nextCores: CoreNode[] = cores.map((c) => ({ ...c }));

  switch (upgradeId) {
    case 'kinetic_boost': {
      const nextDist = Math.min(2, (nextPlayer.pushDistance ?? 1) + 1);
      nextPlayer = { ...nextPlayer, pushDistance: nextDist };
      break;
    }
    case 'arc_chain':
    case 'phase_swap':
      // Tracked via unlockedUpgrades
      break;
    case 'aegis_shield': {
      const nextMaxShield = Math.min(2, (nextPlayer.maxShield ?? 0) + 1);
      nextPlayer = {
        ...nextPlayer,
        maxShield: nextMaxShield,
        shield: nextMaxShield,
        hp: Math.min(nextPlayer.maxHp, nextPlayer.hp + 1)
      };
      break;
    }
    case 'core_patch': {
      nextPlayer = {
        ...nextPlayer,
        hp: Math.min(nextPlayer.maxHp, nextPlayer.hp + 1)
      };
      nextCores = nextCores.map((c) =>
        c.hp > 0 ? { ...c, hp: Math.min(c.maxHp, c.hp + 1) } : c
      );
      break;
    }
    case 'overclock_thrusters': {
      nextPlayer = {
        ...nextPlayer,
        moveRange: Math.min(3, nextPlayer.moveRange + 1),
        collisionBonus: Math.min(2, (nextPlayer.collisionBonus ?? 0) + 1)
      };
      break;
    }
  }

  // Refresh player shield to maxShield at the start of every new wave
  if ((nextPlayer.maxShield ?? 0) > 0) {
    nextPlayer = { ...nextPlayer, shield: nextPlayer.maxShield };
  }

  return { player: nextPlayer, cores: nextCores };
}

export function createEmptyStats(): RunStats {
  return {
    kills: 0,
    pitKills: 0,
    friendlyFireKills: 0,
    collisionKills: 0,
    flawlessWaves: 0,
    turnsElapsed: 0
  };
}

export function computeTacticalScore(
  stats: RunStats,
  state: Pick<GameState, 'phase' | 'cores' | 'turn'>
): TacticalScore {
  const livingCores = state.cores.filter((c) => c.hp > 0).length;
  const isVictory = state.phase === 'victory';
  const raw =
    stats.kills * 100 +
    stats.pitKills * 75 +
    stats.friendlyFireKills * 120 +
    stats.collisionKills * 50 +
    stats.flawlessWaves * 150 +
    livingCores * 200 +
    (isVictory ? 500 : 0) -
    stats.turnsElapsed * 10;

  const score = Math.max(0, raw);
  let rank: 'S' | 'A' | 'B' | 'C' = 'C';
  if (isVictory && score >= 1800) {
    rank = 'S';
  } else if (isVictory && score >= 1300) {
    rank = 'A';
  } else if (isVictory || score >= 800) {
    rank = 'B';
  }

  return { score, rank };
}
