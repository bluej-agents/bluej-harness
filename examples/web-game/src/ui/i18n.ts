import type { ActionErrorCode, GamePhase, TurnEvent } from '../engine/index.ts';

export type Locale = 'zh' | 'en';

export const DEFAULT_LOCALE: Locale = 'zh';

export interface UiMessages {
  readonly docTitle: string;
  readonly brandTitle: string;
  readonly brandSubtitle: string;
  readonly seedLabel: string;
  readonly turnLabel: string;
  readonly phaseLabel: string;
  readonly phases: Record<GamePhase, string>;
  readonly entities: {
    readonly wall: string;
    readonly pit: string;
    readonly player: string;
    readonly core: string;
    readonly enemyPrefix: string;
  };
  readonly legend: {
    readonly reachable: string;
    readonly attackable: string;
    readonly core: string;
    readonly intentLaser: string;
    readonly friendlyFire: string;
  };
  readonly telemetryTitle: string;
  readonly stats: {
    readonly mechHp: string;
    readonly coresAlive: string;
    readonly move: string;
    readonly pulseStrike: string;
    readonly ready: string;
    readonly used: string;
  };
  readonly commandsTitle: string;
  readonly undoMoveBtn: string;
  readonly endTurnBtn: string;
  readonly restartBtn: string;
  readonly combatLogTitle: string;
  readonly banners: {
    readonly victory: string;
    readonly defeat: string;
    readonly blockedPrefix: string;
  };
  readonly langToggleLabel: string;
  readonly cellAria: (x: number, y: number) => string;
}

const MESSAGES: Record<Locale, UiMessages> = {
  zh: {
    docTitle: '霓虹协议 — 战术网格',
    brandTitle: '霓虹协议',
    brandSubtitle: 'v0.3 战术核心',
    seedLabel: '种子',
    turnLabel: '回合',
    phaseLabel: '阶段',
    phases: {
      player_turn: '玩家回合',
      enemy_turn: '敌方回合',
      victory: '胜利',
      defeat: '败北'
    },
    entities: {
      wall: '防火墙',
      pit: '深渊',
      player: '机甲',
      core: '核心',
      enemyPrefix: '病毒-'
    },
    legend: {
      reachable: '可达格 / 机甲',
      attackable: '可推击 / 病毒',
      core: '核心节点',
      intentLaser: '敌方锁定激光',
      friendlyFire: '借刀杀人'
    },
    telemetryTitle: '战况遥测',
    stats: {
      mechHp: '机甲生命',
      coresAlive: '存活核心',
      move: '本回合移动',
      pulseStrike: '脉冲打击',
      ready: '就绪',
      used: '已用'
    },
    commandsTitle: '战术指令',
    undoMoveBtn: '撤销移动',
    endTurnBtn: '结束回合',
    restartBtn: '重新开始',
    combatLogTitle: '战斗日志',
    banners: {
      victory: '胜利 — 所有入侵病毒已被清除！',
      defeat: '败北 — 防御协议已被击穿。',
      blockedPrefix: '操作受阻：'
    },
    langToggleLabel: 'EN',
    cellAria: (x, y) => `网格 ${x},${y}`
  },
  en: {
    docTitle: 'Neon Protocol — Tactical Grid',
    brandTitle: 'Neon Protocol',
    brandSubtitle: 'v0.3 Tactical Core',
    seedLabel: 'SEED',
    turnLabel: 'TURN',
    phaseLabel: 'PHASE',
    phases: {
      player_turn: 'PLAYER TURN',
      enemy_turn: 'ENEMY TURN',
      victory: 'VICTORY',
      defeat: 'DEFEAT'
    },
    entities: {
      wall: 'WALL',
      pit: 'PIT',
      player: 'MECH',
      core: 'CORE',
      enemyPrefix: 'DRONE-'
    },
    legend: {
      reachable: 'Reachable / Mech',
      attackable: 'Pushable / Drone',
      core: 'Core Node',
      intentLaser: 'Locked Laser',
      friendlyFire: 'Friendly Fire'
    },
    telemetryTitle: 'Unit Telemetry',
    stats: {
      mechHp: 'MECH HP',
      coresAlive: 'CORES ALIVE',
      move: 'MOVE',
      pulseStrike: 'PULSE STRIKE',
      ready: 'READY',
      used: 'USED'
    },
    commandsTitle: 'Commands',
    undoMoveBtn: 'Undo Move',
    endTurnBtn: 'End Turn',
    restartBtn: 'Restart',
    combatLogTitle: 'Combat Log',
    banners: {
      victory: 'VICTORY — All invading Drones neutralized.',
      defeat: 'DEFEAT — Defense protocol breached.',
      blockedPrefix: 'Action blocked: '
    },
    langToggleLabel: '中文',
    cellAria: (x, y) => `Cell ${x},${y}`
  }
};

const ERROR_MESSAGES: Record<Locale, Record<ActionErrorCode, string>> = {
  zh: {
    GAME_OVER: '本局已结束，请点击“重新开始”',
    NOT_PLAYER_TURN: '当前不是玩家回合',
    ALREADY_MOVED: '本回合已经移动过了',
    ALREADY_ATTACKED: '本回合已经发动过攻击',
    OUT_OF_BOUNDS: '目标超出 5×5 棋盘范围',
    TILE_BLOCKED: '目标格被障碍或单位阻挡（TILE_BLOCKED）',
    OUT_OF_RANGE: '目标超出行动/攻击范围',
    INVALID_TARGET: '无效的攻击目标',
    NOTHING_TO_UNDO: '本回合尚无可撤销的移动',
    CANNOT_UNDO_AFTER_ATTACK: '发动攻击后无法撤销本回合移动'
  },
  en: {
    GAME_OVER: 'GAME_OVER — Restart to play again',
    NOT_PLAYER_TURN: 'NOT_PLAYER_TURN',
    ALREADY_MOVED: 'ALREADY_MOVED',
    ALREADY_ATTACKED: 'ALREADY_ATTACKED',
    OUT_OF_BOUNDS: 'OUT_OF_BOUNDS',
    TILE_BLOCKED: 'TILE_BLOCKED',
    OUT_OF_RANGE: 'OUT_OF_RANGE',
    INVALID_TARGET: 'INVALID_TARGET',
    NOTHING_TO_UNDO: 'NOTHING_TO_UNDO',
    CANNOT_UNDO_AFTER_ATTACK: 'CANNOT_UNDO_AFTER_ATTACK'
  }
};

function formatEnemyName(enemyId: string, locale: Locale): string {
  const num = enemyId.replace(/^drone-/i, '');
  return locale === 'zh' ? `病毒-${num}` : enemyId;
}

function formatTargetName(
  targetType: 'core' | 'player' | 'enemy',
  targetId: string,
  locale: Locale
): string {
  if (locale === 'en') {
    return targetId;
  }
  if (targetType === 'player') {
    return '机甲';
  }
  if (targetType === 'enemy') {
    return formatEnemyName(targetId, 'zh');
  }
  const num = targetId.replace(/^core-/i, '');
  return `核心-${num}`;
}

export function formatEnemyBadge(enemyId: string, locale: Locale): string {
  const num = enemyId.replace(/^drone-/i, '');
  return `${MESSAGES[locale].entities.enemyPrefix}${num}`;
}

export function parseLocale(raw: string | null | undefined): Locale {
  if (!raw) return DEFAULT_LOCALE;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'en' || normalized.startsWith('en-')) {
    return 'en';
  }
  if (normalized === 'zh' || normalized.startsWith('zh-')) {
    return 'zh';
  }
  return DEFAULT_LOCALE;
}

export function getMessages(locale: Locale): UiMessages {
  return MESSAGES[locale];
}

export function formatActionError(code: ActionErrorCode, locale: Locale): string {
  return ERROR_MESSAGES[locale][code];
}

export function formatTurnEvent(
  event: TurnEvent,
  locale: Locale
): { text: string; kind: 'player' | 'enemy' | 'system' } {
  if (locale === 'en') {
    switch (event.type) {
      case 'turn_start':
        return { text: `--- Turn ${event.turn} ---`, kind: 'system' };
      case 'player_move':
        return {
          text: `Vanguard moved (${event.from.x},${event.from.y}) -> (${event.to.x},${event.to.y})`,
          kind: 'player'
        };
      case 'player_move_undo':
        return {
          text: `Undo Move: Vanguard returned (${event.from.x},${event.from.y}) -> (${event.to.x},${event.to.y})`,
          kind: 'player'
        };
      case 'player_attack':
        return {
          text: `Pulse Push hit ${event.targetId} for ${event.damage} DMG${event.destroyed ? ' [DESTROYED]' : ` (${event.remainingHp} HP left)`}`,
          kind: 'player'
        };
      case 'push_resolved':
        return {
          text: `${event.enemyId} pushed (${event.from.x},${event.from.y}) -> (${event.to.x},${event.to.y})`,
          kind: 'player'
        };
      case 'pit_kill':
        return {
          text: `${event.enemyId} dropped into Data Pit (${event.pitPos.x},${event.pitPos.y}) [INSTANT KILL]`,
          kind: 'player'
        };
      case 'collision_damage': {
        const bumpedLabel =
          event.bumpedType === 'wall'
            ? 'Firewall'
            : event.bumpedType === 'edge'
              ? 'Grid Edge'
              : event.bumpedId ?? event.bumpedType;
        return {
          text: `${event.enemyId} slammed into ${bumpedLabel} for +${event.damage} collision DMG${event.enemyDestroyed ? ' [DESTROYED]' : ` (${event.enemyRemainingHp} HP left)`}`,
          kind: 'player'
        };
      }
      case 'enemy_move':
        return {
          text: `${event.enemyId} advanced (${event.from.x},${event.from.y}) -> (${event.to.x},${event.to.y})`,
          kind: 'enemy'
        };
      case 'enemy_attack':
        if (event.friendlyFire || event.targetType === 'enemy') {
          return {
            text: `[FRIENDLY FIRE] ${event.enemyId} blasted ${event.targetId} for ${event.damage} DMG${event.destroyed ? ' [DESTROYED]' : ` (${event.remainingHp} HP left)`}`,
            kind: 'player'
          };
        }
        return {
          text: `${event.enemyId} hit ${event.targetId} for ${event.damage} DMG${event.destroyed ? ' [DESTROYED]' : ` (${event.remainingHp} HP left)`}`,
          kind: 'enemy'
        };
      case 'enemy_attack_miss':
        return {
          text: `${event.enemyId} fired at (${event.targetPos.x},${event.targetPos.y}) [MISSED]`,
          kind: 'system'
        };
      case 'game_over':
        return {
          text: `${event.outcome.toUpperCase()}: ${event.reason}`,
          kind: 'system'
        };
    }
  }

  switch (event.type) {
    case 'turn_start':
      return { text: `--- 第 ${event.turn} 回合 ---`, kind: 'system' };
    case 'player_move':
      return {
        text: `机甲移动 (${event.from.x},${event.from.y}) -> (${event.to.x},${event.to.y})`,
        kind: 'player'
      };
    case 'player_move_undo':
      return {
        text: `撤销移动：机甲退回 (${event.from.x},${event.from.y}) -> (${event.to.x},${event.to.y})`,
        kind: 'player'
      };
    case 'player_attack':
      return {
        text: `脉冲推击命中 ${formatEnemyName(event.targetId, 'zh')}，造成 ${event.damage} 点伤害${event.destroyed ? ' [已清除]' : `（剩余 ${event.remainingHp} 血）`}`,
        kind: 'player'
      };
    case 'push_resolved':
      return {
        text: `${formatEnemyName(event.enemyId, 'zh')} 被击退 (${event.from.x},${event.from.y}) -> (${event.to.x},${event.to.y})`,
        kind: 'player'
      };
    case 'pit_kill':
      return {
        text: `${formatEnemyName(event.enemyId, 'zh')} 坠入数据深渊 (${event.pitPos.x},${event.pitPos.y}) [瞬间清除]`,
        kind: 'player'
      };
    case 'collision_damage': {
      const bumpedLabel =
        event.bumpedType === 'wall'
          ? '防火墙'
          : event.bumpedType === 'edge'
            ? '边界壁'
            : event.bumpedType === 'core'
              ? formatTargetName('core', event.bumpedId ?? 'core-1', 'zh')
              : formatEnemyName(event.bumpedId ?? 'drone-1', 'zh');
      return {
        text: `${formatEnemyName(event.enemyId, 'zh')} 撞击 ${bumpedLabel}，额外承受 ${event.damage} 点碰撞伤害${event.enemyDestroyed ? ' [已清除]' : `（剩余 ${event.enemyRemainingHp} 血）`}`,
        kind: 'player'
      };
    }
    case 'enemy_move':
      return {
        text: `${formatEnemyName(event.enemyId, 'zh')} 推进 (${event.from.x},${event.from.y}) -> (${event.to.x},${event.to.y})`,
        kind: 'enemy'
      };
    case 'enemy_attack':
      if (event.friendlyFire || event.targetType === 'enemy') {
        return {
          text: `[借刀杀人] ${formatEnemyName(event.enemyId, 'zh')} 误击 ${formatEnemyName(event.targetId, 'zh')}，造成 ${event.damage} 点伤害${event.destroyed ? ' [已清除]' : `（剩余 ${event.remainingHp} 血）`}`,
          kind: 'player'
        };
      }
      return {
        text: `${formatEnemyName(event.enemyId, 'zh')} 攻击 ${formatTargetName(event.targetType, event.targetId, 'zh')}，造成 ${event.damage} 点伤害${event.destroyed ? ' [已损毁]' : `（剩余 ${event.remainingHp} 血）`}`,
        kind: 'enemy'
      };
    case 'enemy_attack_miss':
      return {
        text: `${formatEnemyName(event.enemyId, 'zh')} 攻击空位 (${event.targetPos.x},${event.targetPos.y}) [落空]`,
        kind: 'system'
      };
    case 'game_over':
      return {
        text:
          event.outcome === 'victory'
            ? '胜利：所有入侵病毒已被清除！'
            : event.reason.includes('Core')
              ? '败北：所有核心节点已损毁。'
              : '败北：机甲已被摧毁。',
        kind: 'system'
      };
  }
}
