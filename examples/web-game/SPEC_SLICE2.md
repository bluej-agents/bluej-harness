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
- **IN (Slice 2-B — `S1-06 · v0.3.0`)**:
  - Locked per-turn enemy intents + **Friendly-Fire Bait** (resolving locked enemy attack coordinates against whichever living unit currently stands on that tile — including displaced enemies — plus push-shifted strike vectors and miss events)
  - Turn Move Undo snapshot stack (`undoMove`, `canUndoMove`, locked once `attackEnemy` is executed or turn ends)
  - Full SVG directional laser/telegraph overlays (glowing strike beams, locked target reticles, friendly-fire gold highlight, advance vectors) + Undo button + bilingual i18n (`v0.3`)
  - Live `?seed=42` Browser combo verification (0 console errors + inspected visual screenshots)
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

### 3.4 Locked Intents & Friendly-Fire Bait (`endTurn`, `attackEnemy`, `movePlayer`)
1. **Intent Locking**: `computeEnemyIntents` runs at Turn 1 start (`createGame`) and at the start of every subsequent turn (end of `endTurn`). During `player_turn`, `movePlayer` **preserves** locked `state.intents` so players can dodge telegraphed strikes or bait enemies into locked tiles.
2. **Push-Shifted Intent Vectors**:
   - When `attackEnemy` destroys an enemy (by base damage, collision, or Data Pit), remove its intent from `state.intents`.
   - When `attackEnemy` slides a surviving enemy (`push_resolved`, delta `D = to - from`), shift that enemy's locked `targetPos` (and `moveTo` if present) by `D` so its strike vector moves with it (saving Cores/Player or redirecting the laser onto another enemy). Non-pushed enemies retain their exact locked coordinates.
3. **Locked-Tile Resolution in `endTurn`**:
   - Process living enemies in fixed ID order. **FF1 Invariant**: if an enemy was killed earlier in the same `endTurn` by friendly fire (`hp <= 0`), skip its turn immediately.
   - `attack`: if `targetPos` is in bounds and orthogonally adjacent to `enemy.pos`, resolve strike on `targetPos`.
   - `move_attack`: if `moveTo` is currently walkable, move enemy to `moveTo` (`enemy_move`). Then, if orthogonally adjacent to `targetPos`, resolve strike on `targetPos`.
   - `advance`: if `moveTo` is walkable, move there (`enemy_move`); otherwise fall back to 1 BFS step toward nearest target if available.
   - `wait`: no action.
   - **Strike Resolution on `targetPos`**:
     - Occupied by another living **Enemy** (`victim.id !== attacker.id`): deal `damage` to `victim`, emit `enemy_attack` with `targetType: 'enemy'`, `friendlyFire: true`. Remove `victim` from surviving enemies if `hp === 0`.
     - Occupied by living **Core** or **Player**: deal `damage`, emit `enemy_attack`, enforce E6 defeat short-circuit.
     - Empty / wall / pit / out-of-bounds: emit `enemy_attack_miss` (harmless whiff).
   - Legacy fallback: if `state.intents` has no entry for an enemy (synthetic Slice 1 fixtures), fall back to dynamic Slice 1 move/attack resolution.

### 3.5 Turn Move Undo (`undoMove`, `canUndoMove`)
- `GameState.moveUndoStack?: readonly MoveUndoSnapshot[]` stores `{ playerPos, intents }` snapshots pushed on `movePlayer`.
- `canUndoMove(state)` returns `true` iff `state.phase === 'player_turn' && !state.hasAttacked && (state.moveUndoStack?.length ?? 0) > 0`.
- `undoMove(state)` guards:
  - Terminal phase -> `GAME_OVER`
  - Non-player turn -> `NOT_PLAYER_TURN`
  - `state.hasAttacked === true` -> `CANNOT_UNDO_AFTER_ATTACK`
  - Empty undo stack -> `NOTHING_TO_UNDO`
- On success: restores `player.pos` and `intents` from top snapshot, sets `hasMoved: false`, pops snapshot, emits `player_move_undo`.
- `attackEnemy` and `endTurn` clear `moveUndoStack` to `[]`.

### 3.6 SVG Tactical Intent Overlays (`src/ui/intent-overlay.ts`)
- Pure SVG overlay `<svg class="intent-overlay" data-testid="intent-overlay" viewBox="0 0 500 500">` positioned over `.grid-board` (`pointer-events: none`).
- Renders:
  - `attack`: neon magenta laser beam + locked target reticle at `targetPos` (switches to high-contrast gold `data-friendly-fire="true"` when another living enemy occupies `targetPos`; dashed muted whiff if `targetPos` is out-of-bounds).
  - `move_attack`: dashed amber advance path (`enemy.pos -> moveTo`) + waypoint node + laser beam + reticle (`moveTo -> targetPos`, gold if friendly-fire).
  - `advance`: dashed amber tactical path with directional chevron (`enemy.pos -> moveTo`).
- Targeted cells receive `data-targeted="true"` (and `data-friendly-fire="true"` when an enemy stands in the crosshairs).

## 4. Binary Acceptance Criteria (Slice 2-A & 2-B)

### Slice 2-A (`v0.2.0` — Complete)
- [x] `npm test` (Vitest) passes 100% covering all Slice 1 regressions + Slice 2-A `pit`, `computeEnemyIntents`, 4 push branches, and G1–G4 boundary cases.
- [x] `npx tsc --noEmit` exits `0`.
- [x] `npm run build` exits `0`.

### Slice 2-B (`S1-06 · v0.3.0` — Complete)
- [x] **Slice 2-B.1 (Friendly-Fire Bait)**: Vitest RED->GREEN covers locked-tile dodge/miss, baiting Drone B into Drone A's locked tile, push-shifting Drone A's laser onto Drone B, FF1 dead-enemy skip, and all Slice 1/2-A regressions.
- [x] **Slice 2-B.2 (Turn Move Undo)**: Vitest RED->GREEN covers move->undo->re-move loop, `CANNOT_UNDO_AFTER_ATTACK`, `NOTHING_TO_UNDO`, `GAME_OVER`, and `endTurn` clearing undo stack.
- [x] **Slice 2-B.3 (SVG Intent Overlays & UI)**: Vitest RED->GREEN covers SVG laser/path/friendly-fire output and bilingual zh/en i18n for all new error codes & turn events; `npx tsc --noEmit` and `npm run build` exit `0`.
- [x] **Live Browser Acceptance (`?seed=42`)**: Real Google Chrome (CDP) verifies initial SVG intent render, Move + Undo, locked laser dodge/miss, Pulse Push Edge Crush + Data Pit instant-kill Flawless Victory, live EN toggle, 0 console/network errors, and 5 inspected visual screenshots.
- [x] **Plugin Release Gate (`v0.3.0`)**: `plugins/bluej/plugin.json` bumped to `0.3.0`, `node evals/structural/run.mjs` and `node --test evals/structural/hooks-and-overlay.test.mjs` 100% green.
