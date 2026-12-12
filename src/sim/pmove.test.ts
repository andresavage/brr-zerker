import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MOVE, TICK } from './constants';
import { accelerate, airAccelerate, applyFriction, wishDirection } from './pmove';

describe('wishDirection', () => {
  it('faces -Z at yaw 0, with +X to the right', () => {
    const out = new Vector3();
    wishDirection(0, 1, 0, out);
    expect(out.z).toBeCloseTo(-1);
    wishDirection(1, 0, 0, out);
    expect(out.x).toBeCloseTo(1);
  });

  it('caps diagonal input strength at 1', () => {
    expect(wishDirection(1, 1, 0, new Vector3())).toBe(1);
  });
});

describe('applyFriction', () => {
  it('removes speed proportionally above stopSpeed', () => {
    const velocity = new Vector3(10, 0, 0);
    applyFriction(velocity, MOVE.friction, TICK);
    expect(velocity.x).toBeCloseTo(10 - 10 * MOVE.friction * TICK);
  });

  it('uses stopSpeed as the floor so slow movement stops quickly', () => {
    const velocity = new Vector3(1, 0, 0);
    applyFriction(velocity, MOVE.friction, TICK);
    expect(velocity.x).toBeCloseTo(1 - MOVE.stopSpeed * MOVE.friction * TICK);
  });
});

describe('accelerate', () => {
  it('never exceeds the wish speed when running straight', () => {
    const velocity = new Vector3();
    const forward = new Vector3(0, 0, -1);
    for (let i = 0; i < 300; i++) {
      applyFriction(velocity, MOVE.friction, TICK);
      accelerate(velocity, forward, MOVE.runSpeed, MOVE.groundAccel, TICK);
    }
    expect(velocity.length()).toBeLessThanOrEqual(MOVE.runSpeed + 1e-6);
    expect(velocity.length()).toBeGreaterThan(MOVE.runSpeed * 0.8);
  });
});

describe('airAccelerate', () => {
  it('does not add speed when holding forward in the air', () => {
    const velocity = new Vector3(0, 0, -MOVE.runSpeed);
    airAccelerate(velocity, new Vector3(0, 0, -1), MOVE.runSpeed, TICK);
    expect(velocity.length()).toBeCloseTo(MOVE.runSpeed);
  });

  it('gains speed when strafing nearly perpendicular to the velocity (strafe-jumping)', () => {
    const velocity = new Vector3(0, 0, -MOVE.runSpeed);
    const wish = new Vector3();
    for (let i = 0; i < 60; i++) {
      // Wish direction 87 degrees off the current heading, as a player turning with the mouse would hold
      const heading = Math.atan2(velocity.x, -velocity.z) + (87 * Math.PI) / 180;
      wish.set(Math.sin(heading), 0, -Math.cos(heading));
      airAccelerate(velocity, wish, MOVE.runSpeed, TICK);
    }
    expect(velocity.length()).toBeGreaterThan(MOVE.runSpeed + 1);
  });
});
