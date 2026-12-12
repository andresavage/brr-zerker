import { describe, expect, it } from 'vitest';
import { WEAPON_ORDER } from '../content/weapons';
import {
  angleDelta,
  isThrown,
  MAX_SWAY,
  MELEE_TIME, // [melee]
  meleePose, // [melee]
  RECOIL,
  recoilCurve,
  swayTarget,
  SWITCH_TIME,
  switchPose,
  THROW_TIME,
  throwPose,
  walkBob,
} from './viewmodelMath';

describe('viewmodel recoil', () => {
  it('snaps up, then settles back to nothing', () => {
    expect(recoilCurve(0, 6)).toBe(0);
    expect(recoilCurve(0.03, 6)).toBeCloseTo(1);
    expect(recoilCurve(0.2, 6)).toBeLessThan(recoilCurve(0.1, 6));
    expect(recoilCurve(2, 6)).toBeLessThan(0.001);
    expect(recoilCurve(-1, 6)).toBe(0);
    expect(recoilCurve(NaN, 6)).toBe(0);
  });

  it('kicks the Avalanche hardest and the Flurry least, and the Flurry jitters', () => {
    for (const id of WEAPON_ORDER) {
      expect(RECOIL.avalanche.kick).toBeGreaterThanOrEqual(RECOIL[id].kick);
      expect(RECOIL.flurry.kick).toBeLessThanOrEqual(RECOIL[id].kick);
    }
    expect(RECOIL.flurry.jitter).toBeGreaterThan(0);
    // Rapid fire settles between shots (0.1 s apart)
    expect(recoilCurve(0.1, RECOIL.flurry.recover)).toBeLessThan(0.25);
  });
});

describe('viewmodel switch', () => {
  it('lowers the old weapon, then raises the new one, in a quarter second', () => {
    expect(switchPose(0)).toEqual({ lower: 0, showNew: false });
    expect(switchPose(SWITCH_TIME / 2 - 0.001).showNew).toBe(false);
    expect(switchPose(SWITCH_TIME / 2 - 0.001).lower).toBeGreaterThan(0.99);
    expect(switchPose(SWITCH_TIME / 2 + 0.001).showNew).toBe(true);
    expect(switchPose(SWITCH_TIME / 2 + 0.001).lower).toBeGreaterThan(0.99);
    expect(switchPose(SWITCH_TIME)).toEqual({ lower: 0, showNew: true });
    expect(switchPose(5)).toEqual({ lower: 0, showNew: true });
    expect(SWITCH_TIME).toBeCloseTo(0.25);
  });
});

describe('snowball throw', () => {
  it('winds back, swings through, lets go of the ball, and comes back with a new one', () => {
    expect(throwPose(0)).toEqual({ reach: -0, lift: 0, ball: true });
    expect(throwPose(0.08).reach).toBeCloseTo(-1);
    expect(throwPose(0.17).reach).toBeCloseTo(1);
    expect(throwPose(0.17).ball).toBe(false);
    expect(throwPose(THROW_TIME - 0.01).ball).toBe(true);
    expect(throwPose(THROW_TIME)).toEqual({ reach: 0, lift: 0, ball: true });
  });

  it('only applies to thrown weapons', () => {
    expect(WEAPON_ORDER.filter(isThrown)).toEqual(['snowball', 'snowbomb']);
  });
});

describe('walk bob and look sway', () => {
  it('bobs only while moving', () => {
    for (const phase of [0, 1, 2, 3]) {
      const bob = walkBob(phase, 0);
      expect(Math.abs(bob.x) + Math.abs(bob.y)).toBe(0);
    }
    expect(walkBob(Math.PI / 2, 1).y).toBeLessThan(0);
  });

  it('trails behind the turn, capped', () => {
    expect(swayTarget(1, 0).x).toBeGreaterThan(0); // turning left pushes it right
    expect(swayTarget(0, 1).y).toBeLessThan(0); // looking up pushes it down
    expect(swayTarget(1000, -1000)).toEqual({ x: MAX_SWAY, y: MAX_SWAY });
    const still = swayTarget(0, 0);
    expect(Math.abs(still.x) + Math.abs(still.y)).toBe(0);
  });

  it('measures look speed across the ±π wrap', () => {
    expect(angleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2);
    expect(angleDelta(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2);
    expect(angleDelta(0.5, 0.7)).toBeCloseTo(0.2);
  });
});

// [melee]
describe('mitten smack pose', () => {
  it('jabs out fast, holds, then comes back; the weapon dips meanwhile', () => {
    expect(meleePose(0)).toEqual({ jab: 0, dip: 0 });
    expect(meleePose(0.07).jab).toBeCloseTo(1);
    expect(meleePose(0.1)).toEqual({ jab: 1, dip: 1 });
    expect(meleePose(0.25).jab).toBeLessThan(1);
    expect(meleePose(0.25).jab).toBeGreaterThan(0);
    expect(meleePose(MELEE_TIME)).toEqual({ jab: 0, dip: 0 });
    expect(meleePose(-1)).toEqual({ jab: 0, dip: 0 });
    expect(meleePose(NaN)).toEqual({ jab: 0, dip: 0 });
  });
});
