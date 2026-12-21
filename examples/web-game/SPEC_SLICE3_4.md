# Neon Protocol — Slice 3 & Slice 4 Executable Specification (Roguelike Loop & Neon Polish)

- **Status**: Approved & Active (`2026-12-21`)
- **Milestones**:
  - **Slice 3** (`S1-07 · v1.0.0-rc.1`): 5-Wave Escalation + 3 Enemy Archetypes (`drone`, `sniper`, `brute`) + Wave 5 `boss` (Overlord) + 6-Card 3-Choose-1 Roguelike Upgrades + `Phase Swap` + Run Scoreboard (`S/A/B/C`)
  - **Slice 4** (`S1-07 · v1.0.0-rc.1`): Zero-Asset Web Audio Synth (with Mute Toggle) + Event-Driven Screen Shake & Floating Damage Popups + Desktop (`1280×800`) & Mobile (`390×844`) Responsive & A11y Polish + Dual-Channel Live Browser Acceptance
- **Tech Stack**: TypeScript + Vite + Vitest (`src/engine/` 100% pure deterministic state machine strictly decoupled from `src/ui/`)

---

## 1. Goal & User Outcome

Upgrade **Neon Protocol** from a single-wave tactical prototype (`v0.3.0`) into a complete, replayable 5-wave cyber-neon tactical Roguelike ready for public browser play:
- Players battle through **5 escalating waves** culminating in the Wave 5 **Overlord Boss**, encountering ranged line-of-sight **Beam Snipers** and heavy **Armored Brutes**.
- After clearing Waves 1–4, players choose **1 of 3 deterministic Protocol Upgrades** to build distinct synergies (2-tile kinetic knockback, arc chain lightning, Phase Swap teleportation, wave-refreshing Aegis Shield, core repair, or thruster/collision overdrive).
- Every impact, collision, pit drop, friendly-fire bait, and upgrade triggers crisp procedural Web Audio SFX (toggleable mute) and floating visual FX across both desktop and mobile viewports.

---

## 2. Scope & Explicit Non-Goals

### Strictly IN
- **Slice 3 Pure Engine (`src/engine/`)**:
  - `EnemyKind = 'drone' | 'sniper' | 'brute' | 'boss'`
  - `GamePhase = 'player_turn' | 'enemy_turn' | 'upgrade_select' | 'victory' | 'defeat'`
  - 5-wave deterministic spawner (`src/engine/waves.ts`) + 6-card 3-choose-1 upgrade system (`src/engine/upgrades.ts`)
  - `selectUpgrade(state, upgradeId)` and `setActiveSkill(state, skill)` (`'pulse_push' | 'phase_swap'`)
  - `RunStats` tracking (`kills`, `pitKills`, `friendlyFireKills`, `collisionKills`, `flawlessWaves`, `turnsElapsed`) and pure `computeTacticalScore(stats, state)` (`S/A/B/C`)
  - Full backward compatibility with all existing Slice 1–2 synthetic fixtures (missing `wave`/`maxWaves` defaults to `1/1`)
- **Slice 4 UI, Audio & Polish (`src/ui/`)**:
  - Bilingual (zh/en) 3-choose-1 upgrade modal (`role="dialog"`), Wave & Shield HUD, active skill switcher, Sniper/Boss multi-tile laser SVG overlay (including mid-ray friendly-fire interception indicators), and Victory/Defeat Tactical Run Summary modal
  - Zero-asset Web Audio API synthesizer (`src/ui/audio.ts`) with persisted mute toggle (`btn-audio-toggle`) and headless/SSR no-op safety
  - Event-driven board shake + floating combat popups (`src/ui/fx.ts`) honoring `prefers-reduced-motion: reduce`
  - Responsive layout verified on desktop (`1280×800`) and mobile (`390×844`) with zero horizontal overflow and touch-friendly controls

### Explicit Non-Goals
- No backend API, cloud leaderboard, or external `.mp3`/`.wav`/raster assets.
- No public web hosting deploy in `S1-07` (deferred to `S1-08`).

---

## 3. Core Data Contracts & Deterministic Rules

### 3.1 Enemy Archetypes & Boss (`src/engine/waves.ts`)

| Kind | HP | Move | Attack | Special Rule |
| :--- | :---: | :---: | :--- | :--- |
| `drone` | 2 | 1 | 1 DMG adjacent melee | Classic Slice 1–2 interceptor |
| `sniper` | 2 | 1 | 1 DMG orthogonal laser ray (`range: 1..3`, wall-blocked) | Locks `rayPath` tiles; on `endTurn`, hits the **first living unit** along `rayPath` (stops at `wall`), enabling mid-ray Friendly-Fire interception |
| `brute` | 4 | 1 | 2 DMG adjacent heavy slam | High-threat core breaker rewarding pit drops, friendly fire, and collision combos |
| `boss` | 6 | 1 | 2 DMG orthogonal laser ray (`range: 1..2`, wall-blocked) | **Pit Guard**: when pushed onto a `pit` tile, does NOT instant-die — stays on its tile and takes `+2` overload collision damage (`bumpedType: 'pit_guard'`) |

### 3.2 5-Wave Deterministic Schedule

- `createGame(seed, { maxWaves = 5 })`: Wave 1 uses `createInitialBoard(seed)` (`2×Drone`, preserving exact `?seed=42` Wave 1 layout!).
- Subsequent waves `w ∈ [2..5]` spawn deterministically using `createRng(seed + w * 9973)` onto unoccupied `'floor'` tiles in `y ∈ [0..1]` (falling back to `y = 2`, then any unoccupied `'floor'` tile if top rows are crowded):
  - **Wave 1**: `drone`, `drone`
  - **Wave 2**: `drone`, `drone`, `sniper`
  - **Wave 3**: `drone`, `sniper`, `brute`
  - **Wave 4**: `drone`, `sniper`, `sniper`, `brute`
  - **Wave 5 (Boss)**: `boss`, `drone`, `sniper`
- Surviving `cores`, `player.pos`, `player.hp`, board `tiles`, and unlocked upgrades persist across waves; `player.shield` refreshes to `player.maxShield` at the start of every new wave.
- `waveDamageTaken`: if `0` HP damage is taken by Player and Cores during a cleared wave, `stats.flawlessWaves += 1`.

### 3.3 6-Card 3-Choose-1 Roguelike Upgrades (`src/engine/upgrades.ts`)

Upon clearing Waves `1..maxWaves - 1` (with `player.hp > 0` and ≥ 1 living Core):
- Emit `wave_cleared`, transition to `phase: 'upgrade_select'`, and deterministically draw 3 distinct eligible upgrades via `createRng(seed + wave * 31337)`:

| Upgrade ID | Effect | Stack / Eligibility Cap |
| :--- | :--- | :--- |
| `kinetic_boost` | `player.pushDistance += 1` (slides step-by-step up to 2 tiles; stops on first pit/wall/edge/unit) | Max `pushDistance = 2` |
| `arc_chain` | After `Pulse Push` resolves, arc lightning jumps from the struck enemy's tile to 1 orthogonally adjacent living enemy (lowest ID tie-break) for `1` DMG (`arc_chain_damage`) | Max 1 stack |
| `phase_swap` | Unlocks toggleable `activeSkill: 'phase_swap'`: consumes attack slot to swap positions with any living enemy within Manhattan distance `≤ 3` (`phase_swap_resolved`); preserves locked enemy intents for baiting | Max 1 stack |
| `aegis_shield` | `player.maxShield += 1`, `player.shield = player.maxShield`, heals Player `+1` HP (up to `maxHp`) | Repeatable (max `maxShield = 2`) |
| `core_patch` | Heals every living Core `+1` HP (up to `maxHp`) and Player `+1` HP (up to `maxHp`) | Always eligible |
| `overclock_thrusters` | `player.moveRange += 1` (max `3`) and `player.collisionBonus += 1` (`+1` collision damage on wall/edge/unit/pit_guard bumps) | Max `moveRange = 3` |

### 3.4 Multi-Step Push, Shield Absorption & Run Scoreboard

- **Multi-Step Push (`pushDistance >= 2`)**: Steps 1 tile at a time along `D = E - P`.
  - On step `k`: if next tile is `pit` → normal enemy `pit_kill` (immediate stop); Boss triggers `pit_guard` collision (`2 + collisionBonus` DMG) and stays at current tile (immediate stop).
  - If next tile is OOB / `wall` / occupied enemy or core → resolves collision (`1 + collisionBonus` DMG) at current tile and stops.
  - If empty `floor` → advances enemy 1 tile (`push_resolved` emitted once for total slide if moved). Shifts enemy's locked intent vector by total `(dx, dy)` moved!
- **Aegis Shield**: When Player takes damage from an enemy strike, if `player.shield > 0`, consume `1` shield, take `0` HP damage, and emit `shield_absorbed` (does NOT count as `waveDamageTaken`!).
- **Tactical Score (`computeTacticalScore`)**:
  - `score = kills * 100 + pitKills * 75 + friendlyFireKills * 120 + collisionKills * 50 + flawlessWaves * 150 + livingCores * 200 + (victory ? 500 : 0) - turnsElapsed * 10` (floored at `0`).
  - Rank: `S` (Victory & score ≥ 1800), `A` (Victory & score ≥ 1300), `B` (Victory or score ≥ 800), `C` (otherwise).

---

## 4. Edge Cases & Failure Modes

1. **Multi-step push hits pit on step 1**: Enemy dies immediately on step 1; step 2 never executes.
2. **Multi-step push slides step 1, bumps wall/unit on step 2**: Enemy ends at step 1 tile, takes collision damage (`1 + collisionBonus`), and its locked intent shifts by 1 tile (actual movement).
3. **Boss Pit Guard**: Pushing `boss` into `pit` emits `collision_damage` (`bumpedType: 'pit_guard'`) and keeps Boss on its tile; if Boss HP drops to 0 from that overload damage, Wave 5 Victory triggers cleanly.
4. **Sniper ray interception**: Pushing or swapping Drone B onto a tile between Sniper A and Core 1 causes Sniper A's `endTurn` laser to hit Drone B (`friendlyFire: true`) and leaves Core 1 undamaged.
5. **Upgrade phase guardrails**: While `phase === 'upgrade_select'`, `movePlayer`, `attackEnemy`, `undoMove`, and `endTurn` all return `{ ok: false, error: 'UPGRADE_PENDING' }`; invalid upgrade IDs return `INVALID_UPGRADE`.
6. **G3 Mutual Destruction on Waves 1–4**: If pushing the last enemy of Wave 2 into the last 1-HP Core destroys both, `phase` transitions to `'defeat'` (NEVER `'upgrade_select'`).
7. **Phase Swap & Undo**: Executing `phase_swap` marks `hasAttacked = true`, clears `moveUndoStack`, and checks `CANNOT_UNDO_AFTER_ATTACK`.
8. **AudioContext Unavailable**: `audio.ts` degrades cleanly to no-op in Node/jsdom/restricted browsers with zero uncaught errors.

---

## 5. Binary Acceptance Criteria

### Automated Checks
- [x] `npm --prefix examples/web-game test` passes 100% (12 test files, 67/67 Vitest passed covering all Slice 1–4 engine/UI/audio/overlay suites).
- [x] `npm --prefix examples/web-game run typecheck` exits `0`.
- [x] `npm --prefix examples/web-game run build` exits `0` (124ms pure static build).

### Live / Visual Checks (Dual-Channel `browser-verify`)
- [x] Desktop (`1280×800`) on `?seed=42`: Wave 1 clear → 3-choose-1 Upgrade Dialog (`inert` backdrop + focus trap) → pick `phase_swap` → Wave 2 spawns Sniper with 3-tile SVG laser ray → audio mute toggle flips state → live `EN` switch → Run Summary Rank card (`62/62` steps PASS, `0` console/page/network errors via Channel B2 `cdp-smoke.mjs`).
- [x] Mobile (`390×844`) on `?seed=42`: zero horizontal overflow (`scrollWidth: 390 <= clientWidth: 390`), 5×5 square board crisp with 44px touch targets and zero badge overlap.
- [x] All captured screenshots visually inspected via `read_file`.
