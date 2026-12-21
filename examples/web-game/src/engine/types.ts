export const GRID_SIZE = 5;
export const DEFAULT_SEED = 42;
export const DEFAULT_MAX_WAVES = 5;

export type TileType = 'floor' | 'wall' | 'pit';

export interface GridPos {
  readonly x: number;
  readonly y: number;
}

export interface CoreNode {
  readonly id: string;
  readonly pos: GridPos;
  readonly hp: number;
  readonly maxHp: number;
}

export type PlayerSkill = 'pulse_push' | 'phase_swap';

export type UpgradeId =
  | 'kinetic_boost'
  | 'arc_chain'
  | 'phase_swap'
  | 'aegis_shield'
  | 'core_patch'
  | 'overclock_thrusters';

export interface PlayerUnit {
  readonly id: string;
  readonly name: string;
  readonly pos: GridPos;
  readonly hp: number;
  readonly maxHp: number;
  readonly moveRange: number;
  readonly attackDamage: number;
  readonly shield?: number;
  readonly maxShield?: number;
  readonly pushDistance?: number;
  readonly collisionBonus?: number;
}

export type EnemyKind = 'drone' | 'sniper' | 'brute' | 'boss';

export interface EnemyUnit {
  readonly id: string;
  readonly kind: EnemyKind;
  readonly name: string;
  readonly pos: GridPos;
  readonly hp: number;
  readonly maxHp: number;
  readonly moveRange: number;
  readonly attackDamage: number;
  readonly attackRange?: number;
  readonly isBoss?: boolean;
}

export type GamePhase =
  | 'player_turn'
  | 'enemy_turn'
  | 'upgrade_select'
  | 'victory'
  | 'defeat';

export interface BoardState {
  readonly seed: number;
  readonly width: number;
  readonly height: number;
  readonly tiles: readonly (readonly TileType[])[];
  readonly cores: readonly CoreNode[];
  readonly player: PlayerUnit;
  readonly enemies: readonly EnemyUnit[];
}

export type EnemyIntent =
  | {
      readonly enemyId: string;
      readonly kind: 'attack';
      readonly targetType: 'core' | 'player';
      readonly targetId: string;
      readonly targetPos: GridPos;
      readonly damage: number;
      readonly rayPath?: readonly GridPos[];
    }
  | {
      readonly enemyId: string;
      readonly kind: 'move_attack';
      readonly moveTo: GridPos;
      readonly targetType: 'core' | 'player';
      readonly targetId: string;
      readonly targetPos: GridPos;
      readonly damage: number;
      readonly rayPath?: readonly GridPos[];
    }
  | {
      readonly enemyId: string;
      readonly kind: 'advance';
      readonly moveTo: GridPos;
    }
  | {
      readonly enemyId: string;
      readonly kind: 'wait';
    };

export interface MoveUndoSnapshot {
  readonly playerPos: GridPos;
  readonly intents: readonly EnemyIntent[];
}

export interface RunStats {
  readonly kills: number;
  readonly pitKills: number;
  readonly friendlyFireKills: number;
  readonly collisionKills: number;
  readonly flawlessWaves: number;
  readonly turnsElapsed: number;
}

export interface TacticalScore {
  readonly score: number;
  readonly rank: 'S' | 'A' | 'B' | 'C';
}

export type TurnEvent =
  | { readonly type: 'player_move'; readonly from: GridPos; readonly to: GridPos }
  | { readonly type: 'player_move_undo'; readonly from: GridPos; readonly to: GridPos }
  | {
      readonly type: 'player_attack';
      readonly targetId: string;
      readonly targetPos: GridPos;
      readonly damage: number;
      readonly remainingHp: number;
      readonly destroyed: boolean;
    }
  | {
      readonly type: 'push_resolved';
      readonly enemyId: string;
      readonly from: GridPos;
      readonly to: GridPos;
    }
  | {
      readonly type: 'pit_kill';
      readonly enemyId: string;
      readonly pitPos: GridPos;
    }
  | {
      readonly type: 'collision_damage';
      readonly enemyId: string;
      readonly enemyPos: GridPos;
      readonly bumpedType: 'wall' | 'edge' | 'enemy' | 'core' | 'pit_guard';
      readonly bumpedPos: GridPos;
      readonly bumpedId?: string;
      readonly damage: number;
      readonly enemyRemainingHp: number;
      readonly enemyDestroyed: boolean;
      readonly bumpedRemainingHp?: number;
      readonly bumpedDestroyed?: boolean;
    }
  | {
      readonly type: 'arc_chain_damage';
      readonly sourcePos: GridPos;
      readonly targetId: string;
      readonly targetPos: GridPos;
      readonly damage: number;
      readonly remainingHp: number;
      readonly destroyed: boolean;
    }
  | {
      readonly type: 'phase_swap_resolved';
      readonly playerFrom: GridPos;
      readonly enemyId: string;
      readonly enemyFrom: GridPos;
    }
  | {
      readonly type: 'shield_absorbed';
      readonly enemyId: string;
      readonly remainingShield: number;
    }
  | { readonly type: 'enemy_move'; readonly enemyId: string; readonly from: GridPos; readonly to: GridPos }
  | {
      readonly type: 'enemy_attack';
      readonly enemyId: string;
      readonly targetType: 'core' | 'player' | 'enemy';
      readonly targetId: string;
      readonly targetPos: GridPos;
      readonly damage: number;
      readonly remainingHp: number;
      readonly destroyed: boolean;
      readonly friendlyFire?: boolean;
    }
  | {
      readonly type: 'enemy_attack_miss';
      readonly enemyId: string;
      readonly targetPos: GridPos;
    }
  | { readonly type: 'wave_cleared'; readonly wave: number; readonly flawless: boolean }
  | { readonly type: 'upgrade_selected'; readonly upgradeId: UpgradeId; readonly nextWave: number }
  | { readonly type: 'turn_start'; readonly turn: number }
  | { readonly type: 'game_over'; readonly outcome: 'victory' | 'defeat'; readonly reason: string };

export interface GameState extends BoardState {
  readonly turn: number;
  readonly wave?: number;
  readonly maxWaves?: number;
  readonly phase: GamePhase;
  readonly hasMoved: boolean;
  readonly hasAttacked: boolean;
  readonly activeSkill?: PlayerSkill;
  readonly unlockedUpgrades?: readonly UpgradeId[];
  readonly upgradeChoices?: readonly UpgradeId[];
  readonly waveDamageTaken?: number;
  readonly stats?: RunStats;
  readonly intents: readonly EnemyIntent[];
  readonly moveUndoStack?: readonly MoveUndoSnapshot[];
  readonly log: readonly TurnEvent[];
}

export type ActionErrorCode =
  | 'GAME_OVER'
  | 'NOT_PLAYER_TURN'
  | 'ALREADY_MOVED'
  | 'ALREADY_ATTACKED'
  | 'OUT_OF_BOUNDS'
  | 'TILE_BLOCKED'
  | 'OUT_OF_RANGE'
  | 'INVALID_TARGET'
  | 'NOTHING_TO_UNDO'
  | 'CANNOT_UNDO_AFTER_ATTACK'
  | 'UPGRADE_PENDING'
  | 'INVALID_UPGRADE'
  | 'SKILL_LOCKED';

export interface ActionResult {
  readonly ok: boolean;
  readonly state: GameState;
  readonly error?: ActionErrorCode;
  readonly events: readonly TurnEvent[];
}

export interface CreateGameOptions {
  readonly maxWaves?: number;
}
