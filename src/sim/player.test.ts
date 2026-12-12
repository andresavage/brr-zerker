import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { MapData, SpawnPoint } from '../content/maps/types';
import { ABILITY, slamHit } from './abilities';
import { Arena } from './arena';
import { MOVE, PLAYER, TICK } from './constants';
import type { InputFrame } from './input';
import { Player } from './player';

const RAMP_ANGLE = Math.atan2(3, 8);
const RAMP_Y = 1.5 - 0.2 / Math.cos(RAMP_ANGLE);

const testMap: MapData = {
  name: 'Test',
  blocks: [
    { pos: [0, -0.5, 0], size: [40, 1, 40], color: 0 },
    // Wall whose near face is at z = -9.5
    { pos: [0, 2, -10], size: [40, 4, 1], color: 0 },
    // Ramp descending from y = 3 at z = -4 to the floor at z = 4
    { pos: [15, RAMP_Y, 0], size: [4, 0.4, Math.hypot(3, 8)], rot: [RAMP_ANGLE, 0, 0], color: 0 },
  ],
  domes: [],
  ice: [{ min: [-15, 5], max: [-5, 15] }],
  jumpPads: [{ pos: [10, 0, 10], radius: 1, launch: [0, 19, 0] }],
  spawns: [{ pos: [0, 2, 0], yaw: 0 }],
  killY: -20,
};

const idle: InputFrame = { moveX: 0, moveZ: 0, jump: false, crouch: false, dodge: null, fire: false, yaw: 0, pitch: 0 };

function spawn(at: SpawnPoint = testMap.spawns[0]) {
  const arena = new Arena(testMap);
  const player = new Player(arena, at);
  const run = (ticks: number, input: Partial<InputFrame> = {}, each?: () => void) => {
    for (let i = 0; i < ticks; i++) {
      player.tick({ ...idle, yaw: player.yaw, ...input }, TICK);
      arena.step();
      each?.();
    }
  };
  run(90);
  return { player, run };
}

const horizontalSpeed = (player: Player) => Math.hypot(player.velocity.x, player.velocity.z);

beforeAll(async () => {
  await RAPIER.init();
});

describe('Player', () => {
  it('falls, lands on the floor and stays there', () => {
    const { player, run } = spawn();
    run(300);
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(0, 1);
    expect(player.velocity.y).toBe(0);
  });

  it('stays on the ground running down a ramp', () => {
    const { player, run } = spawn({ pos: [15, 3.2, -3.5], yaw: Math.PI });
    let groundedTicks = 0;
    run(60, { moveZ: 1 }, () => player.grounded && groundedTicks++);
    expect(groundedTicks).toBeGreaterThan(54);
    expect(player.position.z).toBeGreaterThan(4);
  });

  it('reaches run speed and stays there', () => {
    const { player, run } = spawn({ pos: [0, 0.1, 5], yaw: Math.PI });
    run(120, { moveZ: 1 });
    expect(horizontalSpeed(player)).toBeCloseTo(MOVE.runSpeed, 0);
  });

  it('scales ground run speed by the character speed', () => {
    const { player, run } = spawn({ pos: [0, 0.1, 5], yaw: Math.PI });
    player.speedScale = 0.9;
    run(120, { moveZ: 1 });
    expect(horizontalSpeed(player)).toBeCloseTo(MOVE.runSpeed * 0.9, 0);
  });

  it('stops at a wall instead of passing through it', () => {
    const { player, run } = spawn();
    run(180, { moveZ: 1 });
    expect(player.position.z).toBeGreaterThan(-9.5 + PLAYER.radius - 0.05);
    expect(Math.abs(player.velocity.z)).toBeLessThan(0.5);
  });

  it('slides along a wall when running into it at an angle', () => {
    const { player, run } = spawn();
    run(180, { moveZ: 1, yaw: -0.5 });
    expect(player.position.z).toBeGreaterThan(-9.5 + PLAYER.radius - 0.05);
    expect(player.velocity.x).toBeGreaterThan(3);
  });

  it('jumps about 1.4 m', () => {
    const { player, run } = spawn();
    run(1, { jump: true });
    let peak = 0;
    run(60, {}, () => (peak = Math.max(peak, player.position.y)));
    expect(peak).toBeGreaterThan(1.3);
    expect(peak).toBeLessThan(1.5);
    expect(player.grounded).toBe(true);
  });

  it('dodges with a burst of speed', () => {
    const { player, run } = spawn();
    run(1, { dodge: { x: 1, z: 0 } });
    expect(player.velocity.x).toBeCloseTo(MOVE.dodgeSpeed, 0);
    expect(player.grounded).toBe(false);
  });

  it('gets launched by a jump pad', () => {
    const { player, run } = spawn({ pos: [10, 1, 10], yaw: 0 });
    let peak = 0;
    run(60, {}, () => (peak = Math.max(peak, player.position.y)));
    expect(peak).toBeGreaterThan(6);
  });

  it('keeps sliding much further on ice', () => {
    const coast = (x: number) => {
      const { player, run } = spawn({ pos: [x, 0.1, 10], yaw: Math.PI / 2 });
      player.velocity.set(-8, 0, 0);
      const start = player.position.x;
      run(60);
      return start - player.position.x;
    };
    expect(coast(-6)).toBeGreaterThan(coast(6) * 2);
  });

  it('gets pushed off the ground by knockback', () => {
    const { player, run } = spawn();
    player.knockback(new Vector3(1, 0, 0), 7, 3);
    run(1);
    expect(player.grounded).toBe(false);
    expect(player.velocity.x).toBeGreaterThan(5);
  });

  it('respawns after falling out of the map', () => {
    const { player, run } = spawn();
    player.position.set(0, -50, 0);
    run(1);
    expect(player.position.y).toBeGreaterThan(0);
  });
});

describe('Abilities', () => {
  it('Penguin Belly Slide launches a fast, crouched slide, then goes on cooldown', () => {
    const { player, run } = spawn({ pos: [0, 0.1, 5], yaw: Math.PI });
    player.ability = 'slide';
    run(1, { ability: true });
    expect(player.crouching).toBe(true);
    expect(horizontalSpeed(player)).toBeGreaterThan(ABILITY.slide.speed - 1);
    // Still sliding fast well after a normal stop would have bled the speed
    run(30);
    expect(horizontalSpeed(player)).toBeGreaterThan(ABILITY.slide.speed * 0.8);
    run(60);
    expect(player.crouching).toBe(false);
    // On cooldown: pressing again does nothing
    player.velocity.set(0, 0, 0);
    run(1, { ability: true });
    expect(horizontalSpeed(player)).toBeLessThan(1);
    expect(player.abilityCooldown).toBeGreaterThan(0);
  });

  it('Bear Ground Slam only works in the air, and reports one landing', () => {
    const { player, run } = spawn();
    player.ability = 'slam';
    run(1, { ability: true });
    expect(player.slamming).toBe(false);
    expect(player.abilityCooldown).toBe(0);

    run(1, { jump: true });
    run(5);
    run(1, { ability: true });
    expect(player.slamming).toBe(true);
    expect(player.velocity.y).toBeLessThanOrEqual(-ABILITY.slam.speed);
    let landings = 0;
    run(60, {}, () => (landings += player.consumeSlam() ? 1 : 0));
    expect(landings).toBe(1);
    expect(player.grounded).toBe(true);
    expect(player.abilityCooldown).toBeGreaterThan(0);
  });

  it('does nothing for characters without an active ability', () => {
    const { player, run } = spawn();
    run(1, { ability: true });
    expect(player.abilityCooldown).toBe(0);
    expect(horizontalSpeed(player)).toBeLessThan(0.01);
  });

  it('Ground Slam hits players inside its radius, pushing them away', () => {
    const center = new Vector3(0, 0, 0);
    expect(slamHit(center, new Vector3(3, 0, 0))).toEqual([1, 0, 0]);
    expect(slamHit(center, new Vector3(0, 0, -2))).toEqual([0, 0, -1]);
    expect(slamHit(center, new Vector3(ABILITY.slam.radius + 0.5, 0, 0))).toBeNull();
    expect(slamHit(center, new Vector3(0, 0, -1000))).toBeNull();
  });
});
