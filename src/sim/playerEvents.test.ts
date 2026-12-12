import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import type { MapData, SpawnPoint } from '../content/maps/types';
import { Arena } from './arena';
import { MOVE, TICK } from './constants';
import type { InputFrame } from './input';
import { Player } from './player';

// Player.events drives the movement sound effects: each flag is set only on the tick it happens.

const testMap: MapData = {
  name: 'Test',
  blocks: [{ pos: [0, -0.5, 0], size: [40, 1, 40], color: 0 }],
  domes: [],
  ice: [],
  jumpPads: [{ pos: [10, 0, 10], radius: 1, launch: [0, 19, 0] }],
  spawns: [{ pos: [0, 0.1, 0], yaw: 0 }],
  killY: -20,
};

const idle: InputFrame = { moveX: 0, moveZ: 0, jump: false, crouch: false, dodge: null, fire: false, yaw: 0, pitch: 0 };

type Events = Player['events'];

function spawn(at: SpawnPoint = testMap.spawns[0]) {
  const arena = new Arena(testMap);
  const player = new Player(arena, at);
  /** Runs ticks and returns a copy of every tick's events. */
  const run = (ticks: number, input: Partial<InputFrame> = {}) => {
    const log: Events[] = [];
    for (let i = 0; i < ticks; i++) {
      player.tick({ ...idle, yaw: player.yaw, ...input }, TICK);
      arena.step();
      log.push({ ...player.events });
    }
    return log;
  };
  run(60);
  return { player, run };
}

const count = (log: Events[], flag: keyof Omit<Events, 'landingSpeed'>) => log.filter((e) => e[flag]).length;

beforeAll(async () => {
  await RAPIER.init();
});

describe('Player events', () => {
  it('stay quiet while standing still', () => {
    const { run } = spawn();
    const log = run(60);
    for (const flag of ['jumped', 'dodged', 'padLaunched', 'landed'] as const) expect(count(log, flag)).toBe(0);
  });

  it('flag one jump and one landing at about the jump speed', () => {
    const { run } = spawn();
    const log = [...run(1, { jump: true }), ...run(90)];
    expect(count(log, 'jumped')).toBe(1);
    expect(count(log, 'landed')).toBe(1);
    const landing = log.find((e) => e.landed)!;
    expect(landing.landingSpeed).toBeGreaterThan(MOVE.jumpSpeed * 0.8);
    expect(landing.landingSpeed).toBeLessThan(MOVE.jumpSpeed * 1.3);
  });

  it('flag a dodge', () => {
    const { run } = spawn();
    const log = run(1, { dodge: { x: 1, z: 0 } });
    expect(count(log, 'dodged')).toBe(1);
  });

  it('flag a jump pad launch', () => {
    const { run } = spawn({ pos: [10, 0.1, 10], yaw: 0 });
    // The pad keeps bouncing a player who stands on it: once per ~1.5 s flight, not every tick
    const log = run(200);
    expect(count(log, 'padLaunched')).toBeGreaterThanOrEqual(1);
    expect(count(log, 'padLaunched')).toBeLessThanOrEqual(3);
  });
});
