import type { TurnEvent } from '../engine/index.ts';

export interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, startTime: number): void;
  exponentialRampToValueAtTime(value: number, endTime: number): void;
}

export interface OscillatorLike {
  type: string;
  frequency: AudioParamLike;
  connect(dest: unknown): void;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface GainNodeLike {
  gain: AudioParamLike;
  connect(dest: unknown): void;
}

export interface AudioContextLike {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: unknown;
  resume(): Promise<void>;
  createOscillator(): OscillatorLike;
  createGain(): GainNodeLike;
}

export interface AudioSynthOptions {
  readonly initialMuted?: boolean;
  readonly contextFactory?: () => AudioContextLike | null;
}

export interface AudioSynth {
  isMuted(): boolean;
  setMuted(muted: boolean): void;
  toggleMuted(): boolean;
  playEvents(events: readonly TurnEvent[]): void;
  playError(): void;
  playClick(): void;
}

function defaultContextFactory(): AudioContextLike | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor() as unknown as AudioContextLike;
  } catch {
    return null;
  }
}

export function createAudioSynth(options: AudioSynthOptions = {}): AudioSynth {
  let muted = Boolean(options.initialMuted);
  let ctx: AudioContextLike | null = null;
  const factory = options.contextFactory ?? defaultContextFactory;

  const ensureContext = (): AudioContextLike | null => {
    if (muted) return null;
    if (!ctx) {
      ctx = factory();
    }
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  };

  const playTone = (
    c: AudioContextLike,
    params: {
      type: string;
      freqStart: number;
      freqEnd: number;
      delay: number;
      duration: number;
      volume: number;
    }
  ) => {
    try {
      const start = c.currentTime + params.delay;
      const end = start + params.duration;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = params.type;
      osc.frequency.setValueAtTime(Math.max(20, params.freqStart), start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, params.freqEnd), end);
      gain.gain.setValueAtTime(Math.max(0.0001, params.volume), start);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(start);
      osc.stop(end);
    } catch {
      // Never allow audio device/context errors to abort UI gameplay rendering.
    }
  };

  const playEvents = (events: readonly TurnEvent[]) => {
    if (muted || events.length === 0) return;
    const c = ensureContext();
    if (!c) return;

    let offset = 0;
    for (const event of events) {
      switch (event.type) {
        case 'player_move':
          playTone(c, { type: 'triangle', freqStart: 320, freqEnd: 520, delay: offset, duration: 0.08, volume: 0.06 });
          offset += 0.04;
          break;
        case 'player_move_undo':
          playTone(c, { type: 'sine', freqStart: 460, freqEnd: 280, delay: offset, duration: 0.09, volume: 0.05 });
          offset += 0.04;
          break;
        case 'player_attack':
          playTone(c, { type: 'sawtooth', freqStart: 240, freqEnd: 95, delay: offset, duration: 0.13, volume: 0.09 });
          offset += 0.06;
          break;
        case 'collision_damage':
          playTone(c, { type: 'square', freqStart: 160, freqEnd: 55, delay: offset, duration: 0.15, volume: 0.09 });
          offset += 0.06;
          break;
        case 'pit_kill':
          playTone(c, { type: 'sine', freqStart: 620, freqEnd: 90, delay: offset, duration: 0.24, volume: 0.09 });
          offset += 0.08;
          break;
        case 'arc_chain_damage':
          playTone(c, { type: 'sawtooth', freqStart: 920, freqEnd: 440, delay: offset, duration: 0.12, volume: 0.07 });
          offset += 0.05;
          break;
        case 'phase_swap_resolved':
          playTone(c, { type: 'sine', freqStart: 280, freqEnd: 880, delay: offset, duration: 0.16, volume: 0.08 });
          offset += 0.06;
          break;
        case 'shield_absorbed':
          playTone(c, { type: 'triangle', freqStart: 540, freqEnd: 780, delay: offset, duration: 0.15, volume: 0.08 });
          offset += 0.06;
          break;
        case 'enemy_attack':
          if (event.friendlyFire) {
            playTone(c, { type: 'triangle', freqStart: 523, freqEnd: 784, delay: offset, duration: 0.16, volume: 0.09 });
          } else {
            playTone(c, { type: 'sawtooth', freqStart: 190, freqEnd: 75, delay: offset, duration: 0.14, volume: 0.08 });
          }
          offset += 0.06;
          break;
        case 'wave_cleared':
        case 'upgrade_selected':
          playTone(c, { type: 'triangle', freqStart: 440, freqEnd: 660, delay: offset, duration: 0.11, volume: 0.07 });
          playTone(c, { type: 'triangle', freqStart: 660, freqEnd: 880, delay: offset + 0.09, duration: 0.14, volume: 0.07 });
          offset += 0.14;
          break;
        case 'game_over':
          if (event.outcome === 'victory') {
            playTone(c, { type: 'triangle', freqStart: 523, freqEnd: 659, delay: offset, duration: 0.14, volume: 0.09 });
            playTone(c, { type: 'triangle', freqStart: 659, freqEnd: 1046, delay: offset + 0.12, duration: 0.24, volume: 0.09 });
          } else {
            playTone(c, { type: 'sawtooth', freqStart: 220, freqEnd: 65, delay: offset, duration: 0.3, volume: 0.09 });
          }
          offset += 0.15;
          break;
        default:
          break;
      }
    }
  };

  return {
    isMuted: () => muted,
    setMuted: (next: boolean) => {
      muted = next;
    },
    toggleMuted: () => {
      muted = !muted;
      return muted;
    },
    playEvents,
    playError: () => {
      const c = ensureContext();
      if (!c) return;
      playTone(c, { type: 'square', freqStart: 150, freqEnd: 110, delay: 0, duration: 0.1, volume: 0.06 });
    },
    playClick: () => {
      const c = ensureContext();
      if (!c) return;
      playTone(c, { type: 'sine', freqStart: 520, freqEnd: 620, delay: 0, duration: 0.05, volume: 0.04 });
    }
  };
}
