# Neon Protocol（霓虹协议）— BlueJ Flagship Proving Ground

- **Genre**: 5×5 Cyber Neon Turn-Based Tactical Roguelike Grid Game
- **Stack**: TypeScript + Vite + Vitest (pure frontend, deterministic `?seed=42` mode for automated browser acceptance)
- **Status**: **Slice 2-A Complete (`v0.2.0`)** — Deterministic 5×5 board with purple **Data Pit** tiles, telegraphed enemy intents (`computeEnemyIntents`), **Pulse Push** 4-branch resolution (slide, wall/edge `+1` crush damage, mutual unit collision, instant-kill pit drops), G1–G4 boundary invariants, zero-state-loss `zh/en` bilingual toggle, and cyber-neon SVG visuals verified via **35/35 Vitest tests** + `tsc --noEmit` (0 errors) + Vite static build.

## Local Commands

```bash
cd examples/web-game
npm install
npm test          # 35/35 Vitest deterministic engine & UI suite
npm run typecheck # tsc --noEmit
npm run build     # Pure static production bundle in dist/
npm run dev       # Local dev server (open http://localhost:5173/?seed=42)
```

See [SPEC.md](./SPEC.md) (Slice 1), [SPEC_SLICE2.md](./SPEC_SLICE2.md) (Slice 2 tactical core), and [../../docs/VISION_AND_SPEC.md](../../docs/VISION_AND_SPEC.md) for the full Slices 1–4 roadmap.
