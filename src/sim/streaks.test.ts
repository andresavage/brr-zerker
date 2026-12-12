import { describe, expect, it } from 'vitest';
import { ME, MULTI_WINDOW, QUEUE_MAX, type Splash, SplashQueue, spreeMilestone, spreeName, Streaks } from './streaks';

const names: Record<string, string> = { [ME]: 'Me', a: 'Frosty Penguin', b: 'Polar Bear', c: 'Yeti' };
const ev = (by: string, victim: string, now: number) => ({ by, victim, now, byName: names[by], victimName: names[victim] });
const titles = (splashes: Splash[]) => splashes.map((s) => s.title);

/** A Streaks where the match's first freeze has already happened (between two others). */
function warmed() {
  const s = new Streaks();
  s.freeze(ev('b', 'c', -100));
  return s;
}

describe('Streaks', () => {
  it('announces First Frost once, to everyone', () => {
    const s = new Streaks();
    const first = s.freeze(ev('a', 'b', 0));
    expect(first).toMatchObject([{ title: 'FIRST FROST', size: 'small', sub: 'Frosty Penguin froze Polar Bear', say: 'First frost!' }]);
    expect(s.freeze(ev('b', 'a', 1))).toEqual([]);
  });

  it('says "froze you" when we were First Frost', () => {
    expect(new Streaks().freeze(ev('a', ME, 0))[0].sub).toBe('Frosty Penguin froze you');
  });

  it('makes our own first freeze of the match a big First Frost', () => {
    expect(new Streaks().freeze(ev(ME, 'a', 0))).toMatchObject([{ title: 'FIRST FROST', size: 'big', sub: 'froze Frosty Penguin' }]);
  });

  it('shows a plain freeze as a mid-size FROZE with the name', () => {
    expect(warmed().freeze(ev(ME, 'a', 0))).toMatchObject([{ title: 'FROZE', sub: 'Frosty Penguin', size: 'mid', say: null, level: 0 }]);
  });

  it('escalates freezes within the window up to Brr-zerk, with rising levels', () => {
    const s = warmed();
    const seen = [0, 1, 2, 3, 4, 5].map((i) => s.freeze(ev(ME, 'a', i * (MULTI_WINDOW - 0.5)))[0]);
    expect(seen.map((x) => x.title)).toEqual(['FROZE', 'DOUBLE FREEZE', 'TRIPLE FREEZE', 'MULTI FREEZE', 'BRR-ZERK!', 'BRR-ZERK!']);
    expect(seen.map((x) => x.level)).toEqual([0, 2, 3, 4, 5, 5]);
    expect(seen[1]).toMatchObject({ size: 'big', say: 'Double freeze!', channel: 'multi', tier: 2 });
  });

  it('restarts the multi-freeze after the window', () => {
    const s = warmed();
    s.freeze(ev(ME, 'a', 0));
    expect(s.freeze(ev(ME, 'a', MULTI_WINDOW + 0.1))[0].title).toBe('FROZE');
  });

  it('counts sprees across slow freezes and resets them when we are frozen', () => {
    const s = warmed();
    const at = (n: number) => titles(s.freeze(ev(ME, 'a', n * 10)));
    expect(at(1)).toEqual(['FROZE']);
    expect(at(2)).toEqual(['FROZE']);
    expect(at(3)).toEqual(['FROZE', 'ON ICE']);
    expect(at(4)).toEqual(['FROZE']);
    expect(at(5)).toEqual(['FROZE', 'SNOWTACULAR']);
    expect(s.spree).toBe(5);
    s.freeze(ev('a', ME, 60));
    expect(s.spree).toBe(0);
    expect(at(7)).toEqual(['FROZE']);
  });

  it('resets the multi-freeze when we are frozen', () => {
    const s = warmed();
    s.freeze(ev(ME, 'a', 0));
    s.freeze(ev('b', ME, 1));
    expect(s.freeze(ev(ME, 'a', 2))[0].title).toBe('FROZE');
  });

  it('names every spree milestone, repeating Avalanche every 5 past 10', () => {
    expect([3, 5, 8, 10, 15, 20].map(spreeMilestone)).toEqual([0, 1, 2, 3, 3, 3]);
    expect([1, 2, 4, 9, 11, 14].map(spreeMilestone)).toEqual([-1, -1, -1, -1, -1, -1]);
    expect([2, 3, 7, 9, 12].map(spreeName)).toEqual([null, 'ON ICE', 'SNOWTACULAR', 'UNFREEZABLE', 'AVALANCHE']);
  });

  it("announces other players' sprees as small banners, and resets them when they're frozen", () => {
    const s = warmed();
    s.freeze(ev('a', 'b', 1));
    s.freeze(ev('a', 'c', 2));
    expect(s.freeze(ev('a', 'b', 3))).toMatchObject([{ title: 'ON ICE', size: 'small', sub: 'Frosty Penguin is on ice · 3 in a row', say: null }]);
    s.freeze(ev('b', 'a', 4));
    s.freeze(ev('a', 'b', 5));
    s.freeze(ev('a', 'b', 6));
    expect(s.freeze(ev('a', 'b', 7))[0].title).toBe('ON ICE');
  });

  it('gives an Icebreaker for freezing someone on a spree', () => {
    const s = warmed();
    for (let i = 0; i < 5; i++) s.freeze(ev('a', 'b', i));
    expect(s.freeze(ev(ME, 'a', 100))).toMatchObject([
      { title: 'FROZE' },
      { title: 'ICEBREAKER', sub: "ended Frosty Penguin's snowtacular run", say: 'Icebreaker!' },
    ]);
  });

  it('starts over on reset', () => {
    const s = warmed();
    s.freeze(ev(ME, 'a', 0));
    s.reset();
    expect(s.spree).toBe(0);
    expect(s.freeze(ev('a', 'b', 1))[0].title).toBe('FIRST FROST');
  });
});

const splash = (channel: string, tier: number, size: Splash['size'] = 'big'): Splash => ({
  channel,
  tier,
  level: 1,
  title: `${channel}${tier}`,
  sub: '',
  say: null,
  size,
});

describe('SplashQueue', () => {
  it('shows splashes one at a time, in order', () => {
    const q = new SplashQueue();
    q.push(splash('multi', 1));
    q.push(splash('spree', 3));
    expect(q.next()?.title).toBe('multi1');
    expect(q.next()?.title).toBe('spree3');
    expect(q.next()).toBeNull();
  });

  it('replaces a pending lower tier in the same channel', () => {
    const q = new SplashQueue();
    q.push(splash('first', 1, 'small'));
    q.push(splash('multi', 2));
    q.push(splash('multi', 3));
    expect(q.pending.map((s) => s.title)).toEqual(['multi3', 'first1']);
  });

  it('drops a lower tier when a higher one is already waiting', () => {
    const q = new SplashQueue();
    q.push(splash('multi', 3));
    q.push(splash('multi', 2));
    expect(q.pending.map((s) => s.title)).toEqual(['multi3']);
  });

  it('supersedes the showing splash with a higher tier in its channel, shown next', () => {
    const q = new SplashQueue();
    q.push(splash('multi', 2));
    q.next();
    q.push(splash('spree', 3));
    expect(q.push(splash('multi', 3))).toBe(true);
    expect(q.push(splash('spree', 5))).toBe(false);
    expect(q.next()?.title).toBe('multi3');
  });

  it("puts our splashes ahead of other players' banners", () => {
    const q = new SplashQueue();
    q.push(splash('first', 1, 'small'));
    q.push(splash('spree:a', 3, 'small'));
    q.push(splash('multi', 2));
    expect(q.pending.map((s) => s.title)).toEqual(['multi2', 'first1', 'spree:a3']);
  });

  it(`keeps at most ${QUEUE_MAX} waiting, dropping other players' banners first`, () => {
    const q = new SplashQueue();
    for (let i = 0; i < 3; i++) q.push(splash(`spree:${i}`, 3, 'small'));
    q.push(splash('multi', 2));
    q.push(splash('spree', 3));
    expect(q.pending).toHaveLength(QUEUE_MAX);
    expect(q.pending.map((s) => s.title)).toEqual(['multi2', 'spree3', 'spree:13', 'spree:23']);
  });
});
