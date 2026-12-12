import type { Vector3 } from 'three';
import { MOVE } from './constants';

/** World-space wish direction from move input and view yaw. Returns the input strength, 0 to 1. */
export function wishDirection(moveX: number, moveZ: number, yaw: number, out: Vector3): number {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  // Three.js cameras look down -Z, so yaw 0 faces -Z and right is +X
  out.set(-sin * moveZ + cos * moveX, 0, -cos * moveZ - sin * moveX);
  const length = out.length();
  if (length < 1e-6) return 0;
  out.divideScalar(length);
  return Math.min(length, 1);
}

/** Quake's PM_Friction on horizontal velocity. */
export function applyFriction(velocity: Vector3, friction: number, dt: number) {
  const speed = Math.hypot(velocity.x, velocity.z);
  if (speed < 1e-4) {
    velocity.x = 0;
    velocity.z = 0;
    return;
  }
  const control = Math.max(speed, MOVE.stopSpeed);
  const scale = Math.max(speed - control * friction * dt, 0) / speed;
  velocity.x *= scale;
  velocity.z *= scale;
}

/** Quake's PM_Accelerate: only adds speed along wishDir, up to wishSpeed measured along wishDir. */
export function accelerate(velocity: Vector3, wishDir: Vector3, wishSpeed: number, accel: number, dt: number) {
  addAlong(velocity, wishDir, wishSpeed, accel * wishSpeed * dt);
}

/** Air movement with a capped target speed. Turning while strafing keeps adding speed, which is strafe-jumping. */
export function airAccelerate(velocity: Vector3, wishDir: Vector3, wishSpeed: number, dt: number) {
  addAlong(velocity, wishDir, Math.min(wishSpeed, MOVE.airSpeedCap), MOVE.airAccel * wishSpeed * dt);
}

function addAlong(velocity: Vector3, wishDir: Vector3, targetSpeed: number, maxAdd: number) {
  const current = velocity.x * wishDir.x + velocity.z * wishDir.z;
  const add = Math.min(targetSpeed - current, maxAdd);
  if (add <= 0) return;
  velocity.x += wishDir.x * add;
  velocity.z += wishDir.z * add;
}
