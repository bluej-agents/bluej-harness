# Neon Protocol（霓虹协议）— BlueJ Flagship Proving Ground

- **Genre**: 5×5 Cyber Neon Turn-Based Tactical Roguelike Grid Game
- **Stack**: TypeScript + Vite + Vitest (pure frontend, deterministic `?seed=42` mode for automated browser acceptance)
- **Status**: **Slice 1 Complete (`v0.1.0`)** — Seeded 5×5 board, Vanguard move & Pulse Strike, deterministic Drone BFS AI, Win/Loss loop, Combat Log, zero-state-loss `zh/en` bilingual toggle, cyber-neon SVG icons & segmented HP bars, and Restart verified via 26/26 Vitest tests (20 engine + 6 UI) + live Chrome DevTools E2E.

## Local Commands

```bash
cd examples/web-game
npm install
npm test          # Vitest deterministic engine suite
npm run typecheck # tsc --noEmit
npm run build     # Pure static production bundle in dist/
npm run dev       # Local dev server (open http://localhost:5173/?seed=42)
```

See [SPEC.md](./SPEC.md) for the locked Slice 1 contract and [../../docs/VISION_AND_SPEC.md](../../docs/VISION_AND_SPEC.md) for the full Slices 1–4 roadmap.
