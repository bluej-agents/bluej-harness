import type {
  ActionErrorCode,
  EnemyKind,
  GamePhase,
  TurnEvent,
  UpgradeId
} from '../engine/index.ts';

export type Locale = 'zh' | 'en';

export const DEFAULT_LOCALE: Locale = 'zh';
export const PUBLIC_REPO_URL = 'https://github.com/bluej-agents/bluej-harness';
export const PUBLIC_REPO_CLONE_CMD = 'git clone https://github.com/bluej-agents/bluej-harness.git';

export interface UpgradeCopy {
  readonly title: string;
  readonly tag: string;
  readonly description: string;
}

export interface UiMessages {
  readonly docTitle: string;
  readonly brandTitle: string;
  readonly brandSubtitle: string;
  readonly seedLabel: string;
  readonly waveLabel: string;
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
    readonly shield: string;
    readonly ready: string;
    readonly used: string;
  };
  readonly skills: {
    readonly pulsePush: string;
    readonly phaseSwap: string;
    readonly activeSkillTitle: string;
  };
  readonly commandsTitle: string;
  readonly undoMoveBtn: string;
  readonly endTurnBtn: string;
  readonly restartBtn: string;
  readonly combatLogTitle: string;
  readonly installedUpgradesTitle: string;
  readonly noUpgradesYet: string;
  readonly upgradeModal: {
    readonly title: string;
    readonly subtitle: string;
    readonly selectBtn: string;
  };
  readonly summaryModal: {
    readonly victoryTitle: string;
    readonly defeatTitle: string;
    readonly scoreLabel: string;
    readonly rankLabel: string;
    readonly killsLabel: string;
    readonly pitKillsLabel: string;
    readonly baitKillsLabel: string;
    readonly flawlessLabel: string;
    readonly playAgainBtn: string;
  };
  readonly audio: {
    readonly on: string;
    readonly off: string;
    readonly ariaLabel: string;
  };
  readonly banners: {
    readonly victory: string;
    readonly defeat: string;
    readonly blockedPrefix: string;
  };
  readonly repoFooter: {
    readonly label: string;
    readonly copyBtn: string;
    readonly copiedBtn: string;
    readonly copyAria: string;
  };
  readonly langToggleLabel: string;
  readonly cellAria: (x: number, y: number) => string;
}

const MESSAGES: Record<Locale, UiMessages> = {
  zh: {
    docTitle: '霓虹协议 — 5 波次战术肉鸽',
    brandTitle: '霓虹协议',
    brandSubtitle: 'v1.0 肉鸽协议',
    seedLabel: '种子',
    waveLabel: '波次',
    turnLabel: '回合',
    phaseLabel: '阶段',
    phases: {
      player_turn: '玩家回合',
      enemy_turn: '敌方回合',
      upgrade_select: '协议升级',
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
      attackable: '可作用目标',
      core: '核心节点',
      intentLaser: '敌方锁定激光',
      friendlyFire: '借刀杀人'
    },
    telemetryTitle: '战况遥测',
    stats: {
      mechHp: '机甲生命',
      coresAlive: '存活核心',
      move: '本回合移动',
      pulseStrike: '协议技能',
      shield: '护盾',
      ready: '就绪',
      used: '已用'
    },
    skills: {
      pulsePush: '脉冲推击',
      phaseSwap: '瞬移换位 (≤3)',
      activeSkillTitle: '当前协议'
    },
    commandsTitle: '战术指令',
    undoMoveBtn: '撤销移动',
    endTurnBtn: '结束回合',
    restartBtn: '重新开始',
    combatLogTitle: '战斗日志',
    installedUpgradesTitle: '已装载协议',
    noUpgradesYet: '尚未安装升级协议',
    upgradeModal: {
      title: '波次清除 — 选择 1 项协议升级',
      subtitle: '强化你的机甲构筑以迎战下一波入侵病毒',
      selectBtn: '装载协议'
    },
    summaryModal: {
      victoryTitle: '协议守护成功 — 5 波全清！',
      defeatTitle: '防御协议被击穿',
      scoreLabel: '战术总分',
      rankLabel: '评级',
      killsLabel: '总清除',
      pitKillsLabel: '深渊秒杀',
      baitKillsLabel: '借刀杀人',
      flawlessLabel: '无伤波次',
      playAgainBtn: '再战一局'
    },
    audio: {
      on: '音效开',
      off: '静音',
      ariaLabel: '切换合成音效静音状态'
    },
    banners: {
      victory: '胜利 — 全部 5 波入侵病毒已被清除！',
      defeat: '败北 — 防御协议已被击穿。',
      blockedPrefix: '操作受阻：'
    },
    repoFooter: {
      label: '开源工作流 · BlueJ Harness',
      copyBtn: '复制',
      copiedBtn: '已复制',
      copyAria: '复制 BlueJ Harness git clone 命令'
    },
    langToggleLabel: 'EN',
    cellAria: (x, y) => `网格 ${x},${y}`
  },
  en: {
    docTitle: 'Neon Protocol — 5-Wave Tactical Roguelike',
    brandTitle: 'Neon Protocol',
    brandSubtitle: 'v1.0 Roguelike Protocol',
    seedLabel: 'SEED',
    waveLabel: 'WAVE',
    turnLabel: 'TURN',
    phaseLabel: 'PHASE',
    phases: {
      player_turn: 'PLAYER TURN',
      enemy_turn: 'ENEMY TURN',
      upgrade_select: 'UPGRADE',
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
      attackable: 'Valid Target',
      core: 'Core Node',
      intentLaser: 'Locked Laser',
      friendlyFire: 'Friendly Fire'
    },
    telemetryTitle: 'Unit Telemetry',
    stats: {
      mechHp: 'MECH HP',
      coresAlive: 'CORES ALIVE',
      move: 'MOVE',
      pulseStrike: 'PROTOCOL',
      shield: 'SHIELD',
      ready: 'READY',
      used: 'USED'
    },
    skills: {
      pulsePush: 'Pulse Push',
      phaseSwap: 'Phase Swap (<=3)',
      activeSkillTitle: 'Active Protocol'
    },
    commandsTitle: 'Commands',
    undoMoveBtn: 'Undo Move',
    endTurnBtn: 'End Turn',
    restartBtn: 'Restart',
    combatLogTitle: 'Combat Log',
    installedUpgradesTitle: 'Installed Modules',
    noUpgradesYet: 'No modules installed yet',
    upgradeModal: {
      title: 'Wave Cleared — Choose 1 Protocol Upgrade',
      subtitle: 'Upgrade your Vanguard mech before the next invading wave deploys',
      selectBtn: 'Install Module'
    },
    summaryModal: {
      victoryTitle: 'PROTOCOL SECURED — ALL 5 WAVES CLEARED',
      defeatTitle: 'DEFENSE PROTOCOL BREACHED',
      scoreLabel: 'TACTICAL SCORE',
      rankLabel: 'RANK',
      killsLabel: 'KILLS',
      pitKillsLabel: 'PIT KILLS',
      baitKillsLabel: 'FRIENDLY FIRE',
      flawlessLabel: 'FLAWLESS WAVES',
      playAgainBtn: 'Deploy Again'
    },
    audio: {
      on: 'SFX ON',
      off: 'MUTED',
      ariaLabel: 'Toggle synthesized audio mute'
    },
    banners: {
      victory: 'VICTORY — All 5 invading waves neutralized.',
      defeat: 'DEFEAT — Defense protocol breached.',
      blockedPrefix: 'Action blocked: '
    },
    repoFooter: {
      label: 'Open Source · BlueJ Harness',
      copyBtn: 'Copy',
      copiedBtn: 'Copied',
      copyAria: 'Copy BlueJ Harness git clone command'
    },
    langToggleLabel: '中文',
    cellAria: (x, y) => `Cell ${x},${y}`
  }
};

const UPGRADE_COPY: Record<Locale, Record<UpgradeId, UpgradeCopy>> = {
  zh: {
    kinetic_boost: {
      title: '推击增幅',
      tag: '击退 +1',
      description: '脉冲推击击退距离增至 2 格，沿途逐格判定深渊秒杀或撞墙碰撞。'
    },
    arc_chain: {
      title: '连锁电弧',
      tag: '电弧跳跃',
      description: '脉冲打击命中后，电弧自动跳跃至相邻 1 名病毒并追加 1 点伤害。'
    },
    phase_swap: {
      title: '瞬移换位',
      tag: '主动技能',
      description: '解锁技能切换：与距离 ≤ 3 格的任意病毒互换坐标，轻松借刀杀人。'
    },
    aegis_shield: {
      title: '护盾矩阵',
      tag: '护盾 +1',
      description: '机甲获得 1 层波次刷新护盾（抵消 1 次任意攻击）并回复 1 HP。'
    },
    core_patch: {
      title: '核心修复',
      tag: '紧急维修',
      description: '所有存活核心节点回复 +1 HP，同时机甲回复 +1 HP。'
    },
    overclock_thrusters: {
      title: '过载推进',
      tag: '机动 & 撞击',
      description: '机甲移动力 +1（上限 3），所有推击碰撞伤害额外 +1。'
    }
  },
  en: {
    kinetic_boost: {
      title: 'Kinetic Overdrive',
      tag: 'PUSH +1',
      description: 'Increases Pulse Push distance to 2 tiles, checking pits and collisions step-by-step.'
    },
    arc_chain: {
      title: 'Arc Chain',
      tag: 'LIGHTNING',
      description: 'Pulse Push jumps 1 bonus arc damage to an orthogonally adjacent living enemy.'
    },
    phase_swap: {
      title: 'Phase Swap',
      tag: 'ACTIVE SKILL',
      description: 'Unlocks skill switcher: swap positions with any enemy within distance 3 to set up bait.'
    },
    aegis_shield: {
      title: 'Aegis Shield',
      tag: 'SHIELD +1',
      description: 'Grants +1 wave-refreshing Shield (absorbs 1 incoming hit) and restores +1 Mech HP.'
    },
    core_patch: {
      title: 'Core Patch',
      tag: 'REPAIR',
      description: 'Restores +1 HP to every living Core Node and +1 HP to your Vanguard Mech.'
    },
    overclock_thrusters: {
      title: 'Overclock Drive',
      tag: 'MOVE & CRUSH',
      description: 'Increases Mech move range by +1 (max 3) and adds +1 bonus collision damage.'
    }
  }
};

const ERROR_MESSAGES: Record<Locale, Record<ActionErrorCode, string>> = {
  zh: {
    GAME_OVER: '本局已结束，请点击“重新开始”',
    NOT_PLAYER_TURN: '当前不是玩家回合',
    ALREADY_MOVED: '本回合已经移动过了',
    ALREADY_ATTACKED: '本回合已经发动过技能',
    OUT_OF_BOUNDS: '目标超出 5×5 棋盘范围',
    TILE_BLOCKED: '目标格被障碍或单位阻挡（TILE_BLOCKED）',
    OUT_OF_RANGE: '目标超出行动/技能范围',
    INVALID_TARGET: '无效的目标单位',
    NOTHING_TO_UNDO: '本回合尚无可撤销的移动',
    CANNOT_UNDO_AFTER_ATTACK: '发动技能后无法撤销本回合移动',
    UPGRADE_PENDING: '请先选择 1 项协议升级再继续下一波',
    INVALID_UPGRADE: '无效的协议升级选项',
    SKILL_LOCKED: '尚未解锁瞬移换位协议'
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
    CANNOT_UNDO_AFTER_ATTACK: 'CANNOT_UNDO_AFTER_ATTACK',
    UPGRADE_PENDING: 'UPGRADE_PENDING — Select a protocol upgrade first',
    INVALID_UPGRADE: 'INVALID_UPGRADE',
    SKILL_LOCKED: 'SKILL_LOCKED'
  }
};

export function getUpgradeCopy(id: UpgradeId, locale: Locale): UpgradeCopy {
  return UPGRADE_COPY[locale][id];
}

function formatEnemyName(enemyId: string, locale: Locale): string {
  if (locale === 'en') return enemyId;
  if (enemyId.includes('boss')) return '主脑-BOSS';
  if (enemyId.includes('sniper')) {
    const num = enemyId.split('-').pop() ?? '1';
    return `狙击-${num}`;
  }
  if (enemyId.includes('brute')) {
    const num = enemyId.split('-').pop() ?? '1';
    return `重装-${num}`;
  }
  const num = enemyId.split('-').pop() ?? '1';
  return `病毒-${num}`;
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

export function formatEnemyBadge(
  enemyId: string,
  locale: Locale,
  kind: EnemyKind = 'drone'
): string {
  const num = enemyId.split('-').pop() ?? '1';
  if (kind === 'boss') return locale === 'zh' ? '主脑' : 'BOSS';
  if (kind === 'sniper') return locale === 'zh' ? `狙击-${num}` : `SNIP-${num}`;
  if (kind === 'brute') return locale === 'zh' ? `重装-${num}` : `BRUT-${num}`;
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
              : event.bumpedType === 'pit_guard'
                ? 'Data Pit Guard'
                : event.bumpedId ?? event.bumpedType;
        return {
          text: `${event.enemyId} slammed into ${bumpedLabel} for +${event.damage} collision DMG${event.enemyDestroyed ? ' [DESTROYED]' : ` (${event.enemyRemainingHp} HP left)`}`,
          kind: 'player'
        };
      }
      case 'arc_chain_damage':
        return {
          text: `[ARC CHAIN] Jumped to ${event.targetId} for ${event.damage} DMG${event.destroyed ? ' [DESTROYED]' : ` (${event.remainingHp} HP left)`}`,
          kind: 'player'
        };
      case 'phase_swap_resolved':
        return {
          text: `[PHASE SWAP] Swapped with ${event.enemyId} (${event.playerFrom.x},${event.playerFrom.y}) <-> (${event.enemyFrom.x},${event.enemyFrom.y})`,
          kind: 'player'
        };
      case 'shield_absorbed':
        return {
          text: `[AEGIS SHIELD] Absorbed strike from ${event.enemyId} (${event.remainingShield} shield left)`,
          kind: 'player'
        };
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
      case 'wave_cleared':
        return {
          text: `=== Wave ${event.wave} Cleared${event.flawless ? ' [FLAWLESS]' : ''} ===`,
          kind: 'system'
        };
      case 'upgrade_selected':
        return {
          text: `Installed [${getUpgradeCopy(event.upgradeId, 'en').title}] -> Wave ${event.nextWave}`,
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
            : event.bumpedType === 'pit_guard'
              ? '深渊过载护盾'
              : event.bumpedType === 'core'
                ? formatTargetName('core', event.bumpedId ?? 'core-1', 'zh')
                : formatEnemyName(event.bumpedId ?? 'drone-1', 'zh');
      return {
        text: `${formatEnemyName(event.enemyId, 'zh')} 撞击 ${bumpedLabel}，额外承受 ${event.damage} 点碰撞伤害${event.enemyDestroyed ? ' [已清除]' : `（剩余 ${event.enemyRemainingHp} 血）`}`,
        kind: 'player'
      };
    }
    case 'arc_chain_damage':
      return {
        text: `[连锁电弧] 跳跃命中 ${formatEnemyName(event.targetId, 'zh')}，造成 ${event.damage} 点伤害${event.destroyed ? ' [已清除]' : `（剩余 ${event.remainingHp} 血）`}`,
        kind: 'player'
      };
    case 'phase_swap_resolved':
      return {
        text: `[瞬移换位] 与 ${formatEnemyName(event.enemyId, 'zh')} 互换坐标 (${event.playerFrom.x},${event.playerFrom.y}) <-> (${event.enemyFrom.x},${event.enemyFrom.y})`,
        kind: 'player'
      };
    case 'shield_absorbed':
      return {
        text: `[护盾矩阵] 抵消来自 ${formatEnemyName(event.enemyId, 'zh')} 的伤害（剩余护盾 ${event.remainingShield}）`,
        kind: 'player'
      };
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
    case 'wave_cleared':
      return {
        text: `=== 第 ${event.wave} 波次清除${event.flawless ? ' [无伤]' : ''} ===`,
        kind: 'system'
      };
    case 'upgrade_selected':
      return {
        text: `已装载 [${getUpgradeCopy(event.upgradeId, 'zh').title}] → 进入第 ${event.nextWave} 波`,
        kind: 'system'
      };
    case 'game_over':
      return {
        text:
          event.outcome === 'victory'
            ? '胜利：全部入侵波次已被清除！'
            : event.reason.includes('Core')
              ? '败北：所有核心节点已损毁。'
              : '败北：机甲已被摧毁。',
        kind: 'system'
      };
  }
}
