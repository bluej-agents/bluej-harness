import { DEFAULT_SEED } from './types.ts';

export type RngFn = () => number;

export function parseSeed(raw: string | number | null | undefined): number {
  if (raw === null || raw === undefined) {
    return DEFAULT_SEED;
  }

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) {
      return DEFAULT_SEED;
    }
    return Math.trunc(raw) >>> 0;
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return DEFAULT_SEED;
  }

  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric)) {
    return DEFAULT_SEED;
  }

  return Math.trunc(numeric) >>> 0;
}

/**
 * Pure Mulberry32 deterministic PRNG returning floats in [0, 1).
 */
export function createRng(seed: number): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
