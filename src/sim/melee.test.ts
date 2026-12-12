// [melee]
import { describe, expect, it } from 'vitest';
import { MELEE, meleeCandidates, meleePush, MeleeTimer } from './melee';

const eye = { x: 0, y: 1.6, z: 0 };
/** Looking along -z (yaw 0), level. */
const ahead = { x: 0, y: 0, z: -1 };
const feet = (x: number, z: number, y = 0) => ({ x, y, z });

describe('meleeCandidates: range and cone', () => {
  it('hits someone 1.5 m straight ahead, best point near eye level', () => {
    const hits = meleeCandidates(eye, ahead, feet(0, -1.5));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].angle).toBeLessThan(0.1);
    expect(hits[0].distance).toBeCloseTo(Math.hypot(1.5, 0.15) - 0.4, 2);
  });

  it('reaches 2.3 m to the body surface, not further', () => {
    expect(meleeCandidates(eye, ahead, feet(0, -2.6))).not.toHaveLength(0); // surface about 2.2 m away
    expect(meleeCandidates(eye, ahead, feet(0, -2.9))).toHaveLength(0); // surface about 2.5 m away
  });

  it('misses someone behind or beside', () => {
    expect(meleeCandidates(eye, ahead, feet(0, 1.5))).toHaveLength(0);
    expect(meleeCandidates(eye, ahead, feet(1.8, 0))).toHaveLength(0);
  });

  it('uses a ~70° cone: 25° off is a hit, 60° off is a miss', () => {
    const at = (deg: number) => {
      const r = (deg * Math.PI) / 180;
      return feet(Math.sin(r) * 2, -Math.cos(r) * 2);
    };
    expect(meleeCandidates(eye, ahead, at(25))).not.toHaveLength(0);
    expect(meleeCandidates(eye, ahead, at(60))).toHaveLength(0);
  });

  it('follows the look pitch: looking at the sky misses, looking down at a crouched player hits', () => {
    const up = { x: 0, y: Math.sin(1.2), z: -Math.cos(1.2) };
    expect(meleeCandidates(eye, up, feet(0, -1.5))).toHaveLength(0);
    const down = { x: 0, y: -Math.sin(0.6), z: -Math.cos(0.6) };
    expect(meleeCandidates(eye, down, feet(0, -1.2), 1.1)).not.toHaveLength(0);
  });

  it('sorts candidates by angle, best first', () => {
    const hits = meleeCandidates(eye, ahead, feet(0, -1));
    expect(hits.length).toBeGreaterThan(1);
    for (let i = 1; i < hits.length; i++) expect(hits[i].angle).toBeGreaterThanOrEqual(hits[i - 1].angle);
  });
});

describe('meleePush', () => {
  it('pushes horizontally away from the attacker', () => {
    const [x, y, z] = meleePush(feet(0, 0), feet(3, -4, 2), ahead);
    expect([x, y, z].map((n) => +n.toFixed(3) + 0)).toEqual([0.6, 0, -0.8]);
  });

  it('falls back to the look direction when on top of each other', () => {
    expect(meleePush(feet(1, 1), feet(1, 1), { x: 0, y: -0.5, z: -0.5 })).toEqual([0, 0, -1]);
  });
});

describe('MeleeTimer: cooldown', () => {
  const TICK = 1 / 60;
  const run = (t: MeleeTimer, seconds: number, pressed = false, allowed = true) => {
    let fired = 0;
    for (let i = 0; i < Math.round(seconds / TICK); i++) if (t.update(TICK, pressed, allowed)) fired++;
    return fired;
  };

  it('smacks on the press, then not again until the cooldown is over', () => {
    const t = new MeleeTimer();
    expect(t.update(TICK, true, true)).toBe(true);
    expect(t.swinging).toBe(true);
    expect(t.ready).toBe(false);
    expect(run(t, MELEE.cooldown - 0.2, true)).toBe(0); // mashing during the cooldown does nothing
    expect(run(t, 0.3)).toBe(0);
    expect(t.ready).toBe(true);
    expect(t.update(TICK, true, true)).toBe(true);
  });

  it('holding the key swings once per cooldown', () => {
    const t = new MeleeTimer();
    expect(run(t, 3, true)).toBe(Math.ceil(3 / MELEE.cooldown));
  });

  it('buffers a press made just before the cooldown ends', () => {
    const t = new MeleeTimer();
    t.update(TICK, true, true);
    run(t, MELEE.cooldown - 0.1);
    expect(t.update(TICK, true, true)).toBe(false);
    expect(run(t, 0.12)).toBe(1);
  });

  it('shows the swing for about a quarter second', () => {
    const t = new MeleeTimer();
    t.update(TICK, true, true);
    run(t, MELEE.showTime - 0.05);
    expect(t.swinging).toBe(true);
    run(t, 0.1);
    expect(t.swinging).toBe(false);
  });

  it('does nothing while not allowed (frozen, countdown), and drops the buffered press', () => {
    const t = new MeleeTimer();
    expect(run(t, 1, true, false)).toBe(0);
    t.update(TICK, true, false);
    expect(t.update(TICK, false, true)).toBe(false);
    expect(t.fraction).toBe(1);
  });
});
