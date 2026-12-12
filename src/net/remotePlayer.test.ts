import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { Arena } from '../sim/arena';
import type { PlayerState } from './protocol';
import { RemotePlayer, STALE_MS } from './remotePlayer';

const state = (time: number): PlayerState => ({
  time,
  position: [1, 0, 2],
  velocity: [0, 0, 0],
  yaw: 0,
  pitch: 0,
  bellySliding: false, // [abilityanim]
  slamming: false, // [abilityanim]
  meleeing: false, // [melee]
  crouching: false,
  frozen: false,
  health: 100,
  stacks: 0,
  invisible: false,
  brrzerk: false,
});

beforeAll(async () => {
  await RAPIER.init();
});

describe('RemotePlayer presence', () => {
  it('goes inactive after STALE_MS of silence and parks its collider out of the world', () => {
    const arena = new Arena({ name: 't', blocks: [], domes: [], ice: [], jumpPads: [], spawns: [], killY: -20 });
    const remote = new RemotePlayer('p1', 'Ana', arena);
    remote.receive(state(0), 1000);
    remote.sample(1200);
    expect(remote.isActive(1200)).toBe(true);
    expect(remote.collider.translation().y).toBeGreaterThan(-1);

    remote.sample(1000 + STALE_MS + 1);
    expect(remote.isActive(1000 + STALE_MS + 1)).toBe(false);
    expect(remote.collider.translation().y).toBeLessThan(-500);

    // Coming back (e.g. a background tab returning) makes them active again
    remote.receive(state(STALE_MS + 100), 1000 + STALE_MS + 100);
    expect(remote.isActive(1000 + STALE_MS + 100)).toBe(true);
  });
});

// [abilityanim]
describe('RemotePlayer ability animation', () => {
  it('sees a slam dive, then exactly one impact per slam', () => {
    const arena = new Arena({ name: 't', blocks: [], domes: [], ice: [], jumpPads: [], spawns: [], killY: -20 });
    const remote = new RemotePlayer('p1', 'Bo', arena);
    const at = (time: number, slamming: boolean, vy: number): PlayerState => ({ ...state(time), slamming, velocity: [0, vy, 0] });
    // Packets 33 ms apart; playback runs 100 ms behind
    remote.receive(at(0, true, -28), 0);
    remote.receive(at(33, true, 0), 33);
    remote.receive(at(66, true, 0), 66);
    remote.receive(at(99, false, 0), 99);
    remote.sample(100);
    expect(remote.slamPhase).toBe('dive');
    expect(remote.takeSlamImpact()).toBe(false);
    remote.sample(140);
    expect(remote.slamPhase).toBe('impact');
    expect(remote.takeSlamImpact()).toBe(true);
    remote.sample(170);
    expect(remote.takeSlamImpact()).toBe(false);
    remote.sample(220);
    expect(remote.slamPhase).toBe('none');
    // The next slam gets its own impact
    remote.receive(at(132, true, 0), 132);
    remote.sample(240);
    expect(remote.takeSlamImpact()).toBe(true);
  });

  it('reads the belly slide flag', () => {
    const arena = new Arena({ name: 't', blocks: [], domes: [], ice: [], jumpPads: [], spawns: [], killY: -20 });
    const remote = new RemotePlayer('p1', 'Pip', arena);
    remote.receive({ ...state(0), bellySliding: true }, 0);
    remote.sample(150);
    expect(remote.bellySliding).toBe(true);
  });
});
