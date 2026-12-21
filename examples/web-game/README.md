# Neon Protocol（霓虹协议）— BlueJ Flagship Proving Ground

- **Live Demo**: [https://fuseintellect.com/neonprotocol/](https://fuseintellect.com/neonprotocol/) ([deterministic seed `?seed=42`](https://fuseintellect.com/neonprotocol/?seed=42))
- **Genre**: 5×5 Cyber Neon Turn-Based Tactical Roguelike Grid Game
- **Stack**: TypeScript + Vite + Vitest (100% pure static frontend, zero external audio/image assets, deterministic `?seed=42` mode for automated browser acceptance)
- **Status**: **`v1.0.0` (Slices 1–4 Complete)** — 5 escalating tactical waves (Drone, Sniper, Brute, and Wave 5 Boss with `Pit Guard`), locked enemy intents with SVG targeting lasers and friendly-fire bait, 4-branch `Pulse Push` collisions (empty slide / pit instakill / wall-or-edge slam / unit-to-unit collision), pre-attack Move Undo stack, between-wave 3-choose-1 roguelike upgrades from a 6-card pool (`Phase Swap`, `Arc Chain`, `Kinetic Overdrive`, `Aegis Shield`, `Core Patch`, `Overclock Drive`), Web Audio synth sound effects, floating combat FX & tactical S/A/B/C scoring, zero-state-loss `中文/EN` toggle, and desktop (`1280×800`) + mobile (`390×844`) responsive layout — verified via **67/67 Vitest tests** and **62-step real Chrome CDP acceptance**.

## Local Commands

```bash
cd examples/web-game
npm install
npm test          # 67/67 Vitest tests across 12 engine & UI suites
npm run typecheck # tsc --noEmit (0 errors)
npm run build     # Pure static production bundle in dist/ (relative base './')
npm run dev       # Local dev server (open http://localhost:5173/?seed=42)
```

## Pure Static Deployment

`vite.config.ts` sets `base: './'` and `index.html` embeds its SVG favicon inline, so `dist/` can be hosted at any domain root or subpath (such as `https://fuseintellect.com/neonprotocol/`) on Nginx, object storage, or any static CDN with zero backend dependencies.

## Specifications

- [SPEC.md](./SPEC.md) — Slice 1 core 5×5 tactical contract
- [SPEC_SLICE2.md](./SPEC_SLICE2.md) — Slice 2 pit terrain, locked intents, push chains, friendly-fire bait & Undo
- [SPEC_SLICE3_4.md](./SPEC_SLICE3_4.md) — Slices 3–4 5-wave roguelike progression, upgrades, Boss `Pit Guard`, Web Audio & responsive polish
- [VISION_AND_SPEC.md](../../docs/VISION_AND_SPEC.md) — Full product vision and game roadmap
