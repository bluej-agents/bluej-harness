# Neon Protocol — Slice 2 Executable Specification (Tactical Core)

- **Status**: Locked (`2026-12-14`)
- **Milestones**:
  - **Slice 2-A** (`S1-04 · v0.2.0`): Full Slice 2 Spec + Pure Tactical Engine (`pit`, `EnemyIntent`, `Pulse Push` knockback/collision/pit-kill) + Minimal UI Compatibility
  - **Slice 2-B** (`S1-06 · v0.3.0`): Friendly-Fire Bait Locked-Tile Resolution + Turn Move Undo Stack + Full SVG Intent Overlays + Live Browser `?seed=42` Combo Acceptance
- **Tech Stack**: TypeScript + Vite + Vitest (Pure Engine `src/engine/` strictly decoupled from `src/ui/`)

---

## 1. Goal & User Outcome

Upgrade **Neon Protocol** from a basic move-and-hit skeleton into a deterministic *Into the Breach*-style tactical puzzle engine where positioning, hazards, and telegraphed enemy intentions drive every turn:
- **Slice 2-A**: Players can see deterministic enemy intents, leverage **Data Pit** tiles, and execute **Pulse Push** knockbacks (slide, wall/edge crush `+1` DMG, unit-to-unit collision `+1` DMG each, and instant-kill pit drops).
- **Slice 2-B**: Players can bait enemies into killing each other via locked telegraphed strikes (**Friendly-Fire Bait**) and undo movement before attacking (**Turn Undo**), verified live in Chrome on `?seed=42`.

## 2. Scope & Explicit Non-Goals

- **IN (Slice 2-A — `v0.2.0`)**:
  - `TileType = 'floor' | 'wall' | 'pit'` with deterministic 1 `pit` tile generation in `y ∈ [1..3]` avoiding `(2, 3)` and maintaining full `'floor'` BFS connectivity
  - Pure deterministic `computeEnemyIntents(state)` stored on `GameState.intents`
  - `Pulse Push` resolution inside `attackEnemy`: 1 base damage + 1-tile knockback along `(E - P)` vector (empty slide, `pit` instant kill, `wall`/edge `+1` collision damage, occupied unit `+1` mutual collision damage)
  - Strict G1–G4 boundary invariants (base-kill short-circuit, edge-as-wall crush, Core-destruction Defeat priority, pit impassability for movement)
  - Minimal UI compatibility (`pit` tile rendering, bilingual i18n formatting for new push/collision/pit events, `v0.2` subtitle)
- **DEFERRED to Slice 2-B (`S1-06 · v0.3.0`)**:
  - Friendly-Fire Bait (resolving locked enemy attack coordinates against whichever unit currently stands on that tile, including displaced enemies)
  - Turn Move Undo snapshot stack (`undoMove`)
  - Full SVG directional laser/telegraph overlays and live `?seed=42` combo Browser verification
- **OUT (Deferred to Slices 3–4)**:
  - Multi-wave progression, additional enemy archetypes, 3-choose-1 Roguelike upgrades, audio SFX, particle FX

## 3. Core Data Contracts & Deterministic Rules

### 3.1 Board Generation (`createInitialBoard`)
- Preserves Slice 1 fixed spine: 2 Core Nodes at `(1, 4)` and `(3, 4)`, Vanguard Mech at `(2, 3)`, 2 Firewall `wall` tiles in `y ∈ [1..3]`.
- Adds **1 Data Pit (`pit`)** deterministically placed on a remaining empty `floor` tile in `y ∈ [1..3]` (excluding `(2, 3)`) while verifying `isBoardConnected(tiles)` stays `true` across all `'floor'` tiles.
- Both `wall` and `pit` tiles are non-walkable (`isTileWalkable === false`).

### 3.2 Telegraphed Enemy Intent (`computeEnemyIntents`)
For each living enemy in fixed ID order, compute deterministic `EnemyIntent`:
- `kind: 'attack'`: Enemy is already adjacent to a living target (same priority as Slice 1: Core first -> lowest `y` -> lowest `x` -> Player). Stores `targetPos`, `targetId`, `targetType`, `damage`.
- `kind: 'move_attack'`: Enemy is not adjacent, moves 1 BFS step to `moveTo`, and is then adjacent to a living target. Stores `moveTo`, `targetPos`, `targetId`, `targetType`, `damage`.
- `kind: 'advance'`: Enemy moves 1 BFS step to `moveTo` without reaching adjacent attack range.
- `kind: 'wait'`: Boxed-in enemy with no valid adjacent target or BFS step.

### 3.3 Pulse Push Resolution (`attackEnemy`)
Given player at `P` and orthogonally adjacent target enemy `E`:
1. Compute unit push vector `D = { x: E.pos.x - P.pos.x, y: E.pos.y - P.pos.y }`, destination `T = { x: E.pos.x + D.x, y: E.pos.y + D.y }`.
2. Apply base damage `state.player.attackDamage` (1) to `E` and emit `player_attack`.
3. **G1 Short-Circuit**: If `E.hp <= 0` after base damage, remove `E`, evaluate Victory, and stop (no knockback, no collision, no pit kill).
4. Otherwise resolve knockback toward `T`:
   - **Out-of-Bounds or `wall` (G2)**: `E` stays at `E.pos`, takes `+1` collision damage (`collision_damage` with `bumpedType: 'wall' | 'edge'`).
   - **`pit` tile**: `E` moves to `T` and is instantly destroyed (`hp = 0`, removed from `enemies`, emits `pit_kill`).
   - **Occupied by living Enemy or Core Node**: `E` stays at `E.pos` and takes `+1` collision damage; the obstacle unit also takes `+1` collision damage (`collision_damage` with `bumpedType: 'enemy' | 'core'`, `bumpedId`). Remove any enemy whose HP reaches `0`.
   - **Empty `floor` tile**: `E` moves to `T` (`push_resolved` with `from`, `to`).
5. **G3 Win/Loss Invariant Order**:
   - Check **Defeat FIRST**: `player.hp <= 0 || cores.every(c => c.hp <= 0)` -> `'defeat'` (Core protection takes priority on mutual destruction).
   - Check **Victory SECOND**: `livingEnemies.length === 0 && player.hp > 0 && hasLivingCore` -> `'victory'`.

## 4. Binary Acceptance Criteria (Slice 2-A)

- [ ] `npm test` (Vitest) passes 100% covering all Slice 1 regressions + Slice 2-A `pit`, `computeEnemyIntents`, 4 push branches, and G1–G4 boundary cases.
- [ ] `npx tsc --noEmit` exits `0`.
- [ ] `npm run build` exits `0`.
