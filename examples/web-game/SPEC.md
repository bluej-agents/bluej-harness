# Neon Protocol — Slice 1 Executable Specification

- **Status**: Locked (`2026-12-08`)
- **Milestone**: `S1-02 · v0.1-B` (Target Git Tag: `v0.1.0`)
- **Tech Stack**: TypeScript + Vite + Vitest (Pure Frontend, Zero Heavy Game Engine)

---

## 1. Goal & User Outcome

Deliver a deterministic (`?seed=42`), self-contained, playable **5×5 turn-based tactical grid skeleton** in `examples/web-game/` where a player can move their Vanguard mech, attack basic Drone viruses, end their turn to resolve deterministic enemy actions, reach Victory or Defeat, and restart cleanly.

## 2. Scope & Explicit Non-Goals

- **IN (Slice 1)**:
  - 5×5 cyber-neon grid (`floor` and `wall` tiles)
  - Deterministic seed parsing (`?seed=`, default `42`) and pure Mulberry32 PRNG
  - 1 Player Mech (`Vanguard`), 2 Core Nodes, 2 Firewall obstacles, 2 Basic Viruses (`Drone`)
  - Player Turn: max 1 orthogonal BFS Move (range 2) + max 1 adjacent `Pulse Strike` (damage 1), in either order
  - Enemy Turn: deterministic Drone movement (1 step toward nearest target) + immediate adjacent attack (damage 1)
  - Immediate Victory/Defeat invariants, structured combat log, and Restart
- **OUT (Deferred to Slices 2–4)**:
  - Enemy telegraphed intent preview lines (Slice 2)
  - Push/knockback, wall collision bonus damage, Data Pit instant-kill, friendly-fire bait chains, Turn Undo (Slice 2)
  - Multi-wave progression (Waves 2–5), additional enemy archetypes, 3-choose-1 Roguelike upgrades (Slice 3)
  - Screen shake, particle FX, Web Audio synth SFX, mobile polish (Slice 4)

## 3. Architecture & Module Boundary

- `src/engine/` — Pure TypeScript deterministic state machine (**zero DOM / `window` / `document` imports**):
  - `types.ts`: Core immutable state contracts, events, and error codes
  - `rng.ts`: `parseSeed` + `createRng` (Mulberry32)
  - `board.ts`: Grid helpers, BFS shortest-path & connectivity validation, deterministic initial layout
  - `game.ts`: `createGame`, `getReachableTiles`, `getAttackableTargets`, `movePlayer`, `attackEnemy`, `endTurn`, `restartGame`
  - `index.ts`: Public engine barrel
- `src/ui/` — Thin DOM/CSS presentation layer reading `GameState` and dispatching pure engine transitions:
  - `render.ts`: 5×5 grid (`data-cell="x-y"`), HUD (`data-testid` anchors), reachable/attackable highlights, combat log, victory/defeat banner
  - `styles.css`: High-contrast cyber-neon dark layout
- `src/main.ts` — URL `?seed=` binding and UI event controller

## 4. Core Data Contracts & Deterministic Rules

- **Coordinates**: `x ∈ [0..4]` (column, left → right), `y ∈ [0..4]` (row, top → bottom).
- **Initial Entities**:
  - 2 Core Nodes at `(1, 4)` and `(3, 4)`, each `hp: 2 / maxHp: 2`.
  - 2 Firewall (`wall`) tiles deterministically placed in `y ∈ [1..3]` avoiding `(2, 3)` while preserving full BFS connectivity across all non-wall tiles.
  - 1 Player Mech (`Vanguard`) at `(2, 3)`, `hp: 4 / maxHp: 4`, `moveRange: 2`, `attackDamage: 1`.
  - 2 Basic Drones (`drone-1`, `drone-2`) deterministically placed on empty `floor` tiles in `y ∈ [0..1]`, each `hp: 2 / maxHp: 2`, `moveRange: 1`, `attackDamage: 1`.
- **Turn Structure**:
  - Phases: `'player_turn' | 'enemy_turn' | 'victory' | 'defeat'`.
  - Player may Move then Attack, Attack then Move, do either alone, or End Turn.
  - Actions return `{ ok: boolean; state: GameState; error?: ActionErrorCode; events: TurnEvent[] }` without mutating input state.
- **Enemy AI (`endTurn`)**:
  - Living enemies act in fixed ID order (`drone-1`, `drone-2`).
  - If already orthogonally adjacent to a living target (Core Node or Player): attack immediately (priority: Core Node first → lowest `y` → lowest `x` → Player).
  - Otherwise: move 1 orthogonal step along shortest BFS path to nearest living target (target tie-breaker: Core Node → lowest `y` → lowest `x` → Player; step tie-breaker: `up`, `down`, `left`, `right`). If now adjacent to a living target, attack immediately using the same target priority.
  - Check Win/Loss immediately after every damage instance; short-circuit remaining enemies on terminal state.
- **Win / Loss Invariants**:
  - **Victory**: All enemies destroyed (`hp <= 0`), player alive, ≥ 1 Core Node alive.
  - **Defeat**: Player `hp <= 0` OR all Core Nodes `hp <= 0`.
  - **Terminal Lock**: No gameplay actions allowed in `'victory'` or `'defeat'` until `restartGame`.

## 5. Edge Cases & Failure Modes

- **E1 (Invalid/Missing Seed)**: Non-numeric or empty `?seed=` defaults to `42`; valid numbers normalize via `>>> 0`.
- **E2 (Illegal Move)**: Out-of-bounds, `wall`, self tile, occupied tile, or BFS distance > `moveRange` rejected with unchanged state.
- **E3 (Duplicate Turn Action)**: Second move (`ALREADY_MOVED`) or second attack (`ALREADY_ATTACKED`) rejected.
- **E4 (Illegal Attack Target)**: Empty tile, wall, Core Node, self, diagonal, or non-adjacent enemy rejected without consuming `hasAttacked`.
- **E5 (Immediate Victory)**: Killing the last Drone transitions immediately to `'victory'` without requiring End Turn.
- **E6 (Mid-Enemy-Turn Defeat)**: First Drone causing defeat immediately transitions to `'defeat'` and skips remaining Drones.
- **E7 (Boxed-In Enemy)**: Blocked Drone stays put without overlapping other units or crashing.

## 6. Sub-Slice Plan & Binary Acceptance Gates

1. **Slice 1.1**: Seeded 5×5 Spine & Static Board Render (`board.test.ts` + Vite/TS/Vitest spine + static neon render)
2. **Slice 1.2**: Player Move & Pulse Strike (`player-actions.test.ts` + interactive reachable/attackable UI)
3. **Slice 1.3**: Enemy Turn Resolution, Win/Loss Loop & Live `browser-verify` (`turn-loop.test.ts` + End Turn/Restart/Log UI + `?seed=42` Browser E2E with 0 console errors & screenshot verification)
