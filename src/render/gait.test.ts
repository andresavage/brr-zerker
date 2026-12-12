import { describe, expect, it } from 'vitest';
import { advancePhase, limbSwing, localVelocity, STRIDE } from './gait';

describe('advancePhase', () => {
  it('goes once round per stride and wraps', () => {
    expect(advancePhase(0, STRIDE / 4)).toBeCloseTo(Math.PI / 2);
    expect(advancePhase(0, STRIDE)).toBeCloseTo(0);
    expect(advancePhase(Math.PI, STRIDE * 0.75)).toBeCloseTo(Math.PI / 2);
  });

  it('stays put when not moving', () => {
    expect(advancePhase(1.2, 0)).toBeCloseTo(1.2);
  });
});

describe('limbSwing', () => {
  const phases = [0.3, 1, Math.PI / 2, 2.5, 4, 5.5];

  it('swings the two legs in opposite directions', () => {
    for (const p of phases) expect(limbSwing('leg', 1, p, 1)).toBeCloseTo(-limbSwing('leg', -1, p, 1));
  });

  it('swings each arm against the leg on its own side', () => {
    for (const p of phases) {
      for (const side of [-1, 1]) {
        expect(Math.sign(limbSwing('arm', side, p, 1))).toBe(-Math.sign(limbSwing('leg', side, p, 1)));
      }
    }
  });

  it('is still when standing, and when the legs pass each other', () => {
    for (const p of phases) expect(limbSwing('leg', 1, p, 0)).toBeCloseTo(0);
    expect(limbSwing('leg', 1, 0, 1)).toBeCloseTo(0);
    expect(limbSwing('arm', -1, Math.PI, 1)).toBeCloseTo(0);
  });

  it('scales with walk speed', () => {
    expect(limbSwing('leg', 1, 1, 0.5)).toBeCloseTo(limbSwing('leg', 1, 1, 1) / 2);
  });
});

describe('localVelocity', () => {
  it('reads -z as forward at yaw 0', () => {
    const v = localVelocity(0, -5, 0);
    expect(v.forward).toBeCloseTo(5);
    expect(v.right).toBeCloseTo(0);
  });

  it('follows the camera convention, forward = (-sin yaw, -cos yaw)', () => {
    const yaw = 0.8;
    const v = localVelocity(-Math.sin(yaw) * 3, -Math.cos(yaw) * 3, yaw);
    expect(v.forward).toBeCloseTo(3);
    expect(v.right).toBeCloseTo(0);
  });

  it('reads +x as right at yaw 0 and as forward at yaw -π/2', () => {
    expect(localVelocity(2, 0, 0).right).toBeCloseTo(2);
    expect(localVelocity(2, 0, -Math.PI / 2).forward).toBeCloseTo(2);
  });
});
