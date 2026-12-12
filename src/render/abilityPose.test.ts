import { describe, expect, it } from 'vitest';
import {
  approach,
  impactCurve,
  lurchCurve,
  SLAM_LURCH,
  slamPhase,
  slamPose,
  slamShake,
  slideCamera,
  SLIDE_CAMERA,
  SLIDE_PITCH,
  slidePose,
} from './abilityPose';

describe('belly slide pose', () => {
  it('is neutral standing and about 80° forward flat on the belly', () => {
    const standing = slidePose(0, 1.4, 1);
    expect(standing.pitch).toBe(0);
    expect(standing.lift).toBe(0);
    expect(standing.armX).toBe(0);
    const flat = slidePose(1, 1.4, 1);
    expect(flat.pitch).toBeCloseTo((80 * Math.PI) / 180);
    expect(flat.pitch).toBe(SLIDE_PITCH);
    // Flippers back, feet up, belly pulled back over the player and resting on the snow
    expect(flat.armX).toBeGreaterThan(0);
    expect(flat.legX).toBeGreaterThan(0);
    expect(flat.forward).toBeLessThan(0);
    expect(flat.lift).toBeGreaterThan(0);
  });

  it('wobbles only while down, and only a little', () => {
    for (let t = 0; t < 2; t += 0.05) {
      expect(Math.abs(slidePose(0, 1.4, t).roll)).toBe(0);
      expect(Math.abs(slidePose(1, 1.4, t).roll)).toBeLessThanOrEqual(0.1);
    }
  });

  it('clamps the blend', () => {
    expect(slidePose(2, 1.4, 0).pitch).toBe(SLIDE_PITCH);
    expect(slidePose(-1, 1.4, 0).pitch).toBe(0);
  });
});

describe('ground slam', () => {
  it('reads the phase from the flag and the fall speed', () => {
    expect(slamPhase(false, -28)).toBe('none');
    expect(slamPhase(true, -28)).toBe('dive');
    expect(slamPhase(true, 0)).toBe('impact');
  });

  it('raises the arms overhead in the dive and slams them down on impact', () => {
    const dive = slamPose(1, 0);
    expect(dive.armX).toBeLessThan(-2.5);
    expect(dive.legX).toBeLessThan(0);
    const impact = slamPose(1, 1);
    expect(impact.armX).toBeGreaterThan(-1);
    expect(impact.armX).toBeLessThan(0);
    expect(impact.squash).toBeLessThan(1);
    expect(impact.pitch).toBeGreaterThan(dive.pitch);
    expect(Math.abs(slamPose(0, 0).armX)).toBe(0);
  });

  it('impact snaps in, holds, then eases out', () => {
    const length = 0.45;
    expect(impactCurve(-0.1, length)).toBe(0);
    expect(impactCurve(0, length)).toBe(0);
    expect(impactCurve(0.03, length)).toBeGreaterThan(0.3);
    expect(impactCurve(0.1, length)).toBe(1);
    expect(impactCurve(0.3, length)).toBeGreaterThan(0);
    expect(impactCurve(0.3, length)).toBeLessThan(1);
    expect(impactCurve(length, length)).toBe(0);
    // Never rises again once easing out
    let last = 1;
    for (let t = 0.2; t < length; t += 0.01) {
      const v = impactCurve(t, length);
      expect(v).toBeLessThanOrEqual(last + 1e-9);
      last = v;
    }
  });

  it('shakes harder the closer the landing', () => {
    expect(slamShake(0, 4.5)).toBeCloseTo(0.4);
    expect(slamShake(6, 4.5)).toBeGreaterThan(0);
    expect(slamShake(6, 4.5)).toBeLessThan(slamShake(2, 4.5));
    expect(slamShake(14, 4.5)).toBe(0);
  });
});

describe('local camera', () => {
  it('drops and rolls with the slide blend', () => {
    expect(slideCamera(0)).toEqual({ drop: 0, roll: 0 });
    expect(slideCamera(1)).toEqual(SLIDE_CAMERA);
  });

  it('lurches down and back within its time', () => {
    expect(lurchCurve(-0.01)).toBe(0);
    expect(lurchCurve(SLAM_LURCH.time / 2)).toBeCloseTo(1);
    expect(lurchCurve(SLAM_LURCH.time)).toBe(0);
  });

  it('approach is framerate independent', () => {
    const once = approach(0, 1, 10, 0.1);
    let twice = approach(0, 1, 10, 0.05);
    twice = approach(twice, 1, 10, 0.05);
    expect(twice).toBeCloseTo(once);
    expect(approach(0, 1, 10, 0)).toBe(0);
  });
});
