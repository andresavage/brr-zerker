import { describe, expect, it } from 'vitest';
import {
  distanceGain,
  FAR_DISTANCE,
  FootstepCadence,
  landingGain,
  LOUD_LANDING,
  NEAR_DISTANCE,
  readSetting,
  SOFT_LANDING,
  STRIDE,
  stereoPan,
  writeSetting,
} from './math';

describe('distanceGain', () => {
  it('is full volume up close and silent at the far distance', () => {
    expect(distanceGain(0)).toBe(1);
    expect(distanceGain(NEAR_DISTANCE)).toBe(1);
    expect(distanceGain(FAR_DISTANCE)).toBe(0);
    expect(distanceGain(FAR_DISTANCE * 3)).toBe(0);
  });

  it('falls off steadily with distance', () => {
    let previous = 1;
    for (let d = NEAR_DISTANCE + 0.5; d < FAR_DISTANCE; d += 0.5) {
      const gain = distanceGain(d);
      expect(gain).toBeLessThan(previous);
      expect(gain).toBeGreaterThan(0);
      previous = gain;
    }
  });

  it('treats a NaN distance as close rather than silencing everything', () => {
    expect(distanceGain(NaN)).toBe(1);
  });
});

describe('stereoPan', () => {
  // Yaw 0 faces -Z, so +X is to the right
  it('pans right, left and center relative to where the listener faces', () => {
    expect(stereoPan(5, 0, 0)).toBeCloseTo(0.8);
    expect(stereoPan(-5, 0, 0)).toBeCloseTo(-0.8);
    expect(stereoPan(0, -5, 0)).toBeCloseTo(0);
    expect(stereoPan(0, 5, 0)).toBeCloseTo(0);
  });

  it('follows the listener turning', () => {
    // Turned 90° left (yaw +π/2 faces -X), a sound at -Z is now on the right
    expect(stereoPan(0, -5, Math.PI / 2)).toBeCloseTo(0.8);
    expect(stereoPan(-5, 0, Math.PI / 2)).toBeCloseTo(0);
  });

  it('centers a sound right on top of the listener', () => {
    expect(stereoPan(0, 0, 1.2)).toBe(0);
  });
});

describe('landingGain', () => {
  it('ignores soft landings and scales up to full volume', () => {
    expect(landingGain(0)).toBe(0);
    expect(landingGain(SOFT_LANDING)).toBe(0);
    expect(landingGain((SOFT_LANDING + LOUD_LANDING) / 2)).toBeCloseTo(0.5);
    expect(landingGain(LOUD_LANDING * 2)).toBe(1);
  });
});

describe('FootstepCadence', () => {
  const dt = 1 / 60;

  function walk(cadence: FootstepCadence, speed: number, seconds: number, grounded = true) {
    let steps = 0;
    for (let t = 0; t < seconds - 1e-9; t += dt) if (cadence.update(speed * dt, dt, grounded)) steps++;
    return steps;
  }

  it('steps once per stride while walking on the ground', () => {
    const cadence = new FootstepCadence();
    // 10 m/s for 4 s is 40 m: the first step after half a stride, then one per stride
    expect(walk(cadence, 10, 4)).toBe(Math.floor((40 + STRIDE / 2) / STRIDE));
  });

  it('is silent in the air and when standing still', () => {
    const cadence = new FootstepCadence();
    expect(walk(cadence, 10, 2, false)).toBe(0);
    expect(walk(cadence, 0.5, 2)).toBe(0);
  });

  it('waits half a stride after landing before the first step', () => {
    const cadence = new FootstepCadence();
    walk(cadence, 10, 1, false);
    let ticks = 0;
    while (!cadence.update(10 * dt, dt, true)) ticks++;
    expect((ticks + 1) * 10 * dt).toBeCloseTo(STRIDE / 2, 1);
  });
});

describe('settings storage', () => {
  it('reads and writes through storage', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    } as unknown as Storage;
    writeSetting(() => storage, 'k', '1');
    expect(readSetting(() => storage, 'k')).toBe('1');
  });

  it('survives storage that throws', () => {
    const blocked = () => {
      throw new Error('SecurityError');
    };
    expect(() => writeSetting(blocked, 'k', '1')).not.toThrow();
    expect(readSetting(blocked, 'k')).toBeNull();
  });
});
