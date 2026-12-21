import { describe, expect, it } from 'vitest';
import type { TurnEvent } from '../../engine/index.ts';
import { createAudioSynth, type AudioContextLike } from '../audio.ts';
import { extractEventPopups, shouldShakeBoard } from '../fx.ts';

function createMockAudioContext() {
  const startedOscillators: Array<{ type: string; freq: number }> = [];
  let resumed = false;

  const ctx: AudioContextLike = {
    currentTime: 0,
    state: 'suspended',
    destination: {},
    resume() {
      resumed = true;
      return Promise.resolve();
    },
    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: {
          value: 440,
          setValueAtTime(v: number) {
            osc.frequency.value = v;
          },
          exponentialRampToValueAtTime() {}
        },
        connect() {},
        start() {
          startedOscillators.push({ type: osc.type, freq: osc.frequency.value });
        },
        stop() {}
      };
      return osc;
    },
    createGain() {
      return {
        gain: {
          value: 0.1,
          setValueAtTime() {},
          exponentialRampToValueAtTime() {}
        },
        connect() {}
      };
    }
  };

  return {
    ctx,
    startedOscillators,
    wasResumed: () => resumed
  };
}

describe('Slice 4 — Web Audio Synth & Tactile Combat FX', () => {
  it('degrades safely to no-op when AudioContext is unavailable', () => {
    const synth = createAudioSynth({ contextFactory: () => null });
    expect(synth.isMuted()).toBe(false);
    expect(() =>
      synth.playEvents([
        { type: 'player_move', from: { x: 2, y: 3 }, to: { x: 2, y: 2 } },
        { type: 'pit_kill', enemyId: 'drone-1', pitPos: { x: 1, y: 2 } }
      ])
    ).not.toThrow();
    expect(() => synth.playError()).not.toThrow();
  });

  it('synthesizes cues for turn events and respects mute toggle', () => {
    const mock = createMockAudioContext();
    const synth = createAudioSynth({ contextFactory: () => mock.ctx, initialMuted: false });

    const events: TurnEvent[] = [
      {
        type: 'player_attack',
        targetId: 'drone-1',
        targetPos: { x: 2, y: 2 },
        damage: 1,
        remainingHp: 1,
        destroyed: false
      },
      {
        type: 'pit_kill',
        enemyId: 'drone-1',
        pitPos: { x: 2, y: 1 }
      }
    ];
    synth.playEvents(events);
    expect(mock.wasResumed()).toBe(true);
    expect(mock.startedOscillators.length).toBeGreaterThanOrEqual(2);

    const beforeMuted = mock.startedOscillators.length;
    synth.setMuted(true);
    expect(synth.isMuted()).toBe(true);
    synth.playEvents(events);
    synth.playError();
    expect(mock.startedOscillators.length).toBe(beforeMuted);
  });

  it('extracts localized floating popups and triggers screen shake only on heavy impact events', () => {
    const moveOnly: TurnEvent[] = [
      { type: 'player_move', from: { x: 2, y: 3 }, to: { x: 2, y: 2 } }
    ];
    expect(shouldShakeBoard(moveOnly)).toBe(false);
    expect(extractEventPopups(moveOnly, 'en')).toHaveLength(0);

    const impactEvents: TurnEvent[] = [
      { type: 'pit_kill', enemyId: 'drone-1', pitPos: { x: 1, y: 2 } },
      {
        type: 'arc_chain_damage',
        sourcePos: { x: 1, y: 2 },
        targetId: 'drone-2',
        targetPos: { x: 2, y: 2 },
        damage: 1,
        remainingHp: 1,
        destroyed: false
      },
      {
        type: 'enemy_attack',
        enemyId: 'w2-sniper-1',
        targetType: 'enemy',
        targetId: 'drone-2',
        targetPos: { x: 2, y: 2 },
        damage: 1,
        remainingHp: 0,
        destroyed: true,
        friendlyFire: true
      }
    ];

    expect(shouldShakeBoard(impactEvents)).toBe(true);
    const enPopups = extractEventPopups(impactEvents, 'en');
    const zhPopups = extractEventPopups(impactEvents, 'zh');
    expect(enPopups.some((p) => p.label.includes('VOID'))).toBe(true);
    expect(enPopups.some((p) => p.label.includes('ARC'))).toBe(true);
    expect(enPopups.some((p) => p.label.includes('BAIT'))).toBe(true);
    expect(zhPopups.some((p) => p.label.includes('深渊'))).toBe(true);
    expect(zhPopups.some((p) => p.label.includes('借刀'))).toBe(true);
  });
});
