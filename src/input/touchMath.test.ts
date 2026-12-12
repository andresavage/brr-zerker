import { describe, expect, it } from 'vitest';
import { dodgeDirection, followCenter, lookDelta, STICK_DEAD_ZONE, stickAxes } from './touchMath';

const RADIUS = 60;

describe('stickAxes', () => {
  it('reads zero at rest and inside the dead zone', () => {
    expect(stickAxes(0, 0, RADIUS)).toEqual({ x: 0, z: 0 });
    expect(stickAxes(RADIUS * STICK_DEAD_ZONE * 0.9, 0, RADIUS)).toEqual({ x: 0, z: 0 });
  });

  it('maps thumb up to forward and thumb right to strafe right', () => {
    expect(stickAxes(0, -RADIUS, RADIUS)).toEqual({ x: 0, z: 1 });
    expect(stickAxes(0, RADIUS, RADIUS)).toEqual({ x: 0, z: -1 });
    expect(stickAxes(RADIUS, 0, RADIUS)).toEqual({ x: 1, z: 0 });
    expect(stickAxes(-RADIUS, 0, RADIUS)).toEqual({ x: -1, z: 0 });
  });

  it('ramps analog from the dead zone edge to full travel', () => {
    const dead = RADIUS * STICK_DEAD_ZONE;
    const halfway = dead + (RADIUS - dead) / 2;
    expect(stickAxes(0, -halfway, RADIUS).z).toBeCloseTo(0.5);
    expect(stickAxes(0, -(dead + 0.01), RADIUS).z).toBeLessThan(0.01);
  });

  it('caps at full speed past the rim and keeps the direction', () => {
    const { x, z } = stickAxes(RADIUS * 2, -RADIUS * 2, RADIUS);
    expect(Math.hypot(x, z)).toBeCloseTo(1);
    expect(x).toBeCloseTo(Math.SQRT1_2);
    expect(z).toBeCloseTo(Math.SQRT1_2);
  });
});

describe('followCenter', () => {
  it('stays put while the thumb is within reach', () => {
    const center = { x: 100, y: 100 };
    expect(followCenter(center, { x: 130, y: 140 }, RADIUS)).toBe(center);
  });

  it('drags the center so the thumb sits on the rim', () => {
    const center = followCenter({ x: 100, y: 100 }, { x: 250, y: 100 }, RADIUS);
    expect(center.x).toBeCloseTo(190);
    expect(center.y).toBeCloseTo(100);
  });
});

describe('dodgeDirection', () => {
  it('dodges forward when the stick is idle or barely pushed', () => {
    expect(dodgeDirection({ x: 0, z: 0 })).toEqual({ x: 0, z: 1 });
    expect(dodgeDirection({ x: 0.1, z: -0.1 })).toEqual({ x: 0, z: 1 });
  });

  it('dodges along the stick, at full strength even from a partial push', () => {
    expect(dodgeDirection({ x: -0.5, z: 0 })).toEqual({ x: -1, z: 0 });
    expect(dodgeDirection({ x: 0, z: -0.8 })).toEqual({ x: 0, z: -1 });
    const diagonal = dodgeDirection({ x: 0.4, z: 0.4 });
    expect(diagonal.x).toBeCloseTo(Math.SQRT1_2);
    expect(diagonal.z).toBeCloseTo(Math.SQRT1_2);
  });
});

describe('lookDelta', () => {
  it('turns left when dragging right to left and looks up when dragging up', () => {
    const look = lookDelta(-100, -50, 400);
    expect(look.yaw).toBeGreaterThan(0);
    expect(look.pitch).toBeGreaterThan(0);
  });

  it('scales with screen size, so the same fraction of the screen turns the same amount', () => {
    expect(lookDelta(100, 0, 400).yaw).toBeCloseTo(lookDelta(200, 0, 800).yaw);
  });
});
