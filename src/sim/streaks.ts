// Freeze streaks, UT-style: multi-freezes (quick successive freezes), sprees (freezes without being frozen),
// First Frost (the match's first freeze) and Icebreaker (ending someone's spree). Pure logic: it turns freeze
// events into splashes; ui/splash.ts shows them and audio/sfx.ts plays their stinger and announcer line.

/** A freeze this soon (s) after our previous one escalates the multi-freeze. */
export const MULTI_WINDOW = 4;
/** Ending a spree at least this long earns an Icebreaker. */
export const ICEBREAKER_MIN = 3;
/** The local player's id in freeze events. */
export const ME = 'me';

export type SplashSize = 'big' | 'mid' | 'small';

export interface Splash {
  /** Splashes in the same channel supersede each other: a higher tier replaces a lower one. */
  channel: string;
  tier: number;
  /** Stinger intensity, 0 (a plain freeze) to 5 (Brr-zerk). */
  level: number;
  title: string;
  sub: string;
  /** What the announcer says; null for none. */
  say: string | null;
  size: SplashSize;
}

export interface FreezeEvent {
  /** Who froze, and who got frozen: a peer id, or ME. */
  by: string;
  victim: string;
  byName: string;
  victimName: string;
  /** Seconds, any monotonic clock. */
  now: number;
}

/** Quick successive freezes: index = how many in a row. */
const MULTI: { title: string; say: string | null }[] = [
  { title: '', say: null },
  { title: 'FROZE', say: null },
  { title: 'DOUBLE FREEZE', say: 'Double freeze!' },
  { title: 'TRIPLE FREEZE', say: 'Triple freeze!' },
  { title: 'MULTI FREEZE', say: 'Multi freeze!' },
  { title: 'BRR-ZERK!', say: 'Brrr-zerk!' },
];

/** Spree milestones: freezes without being frozen. Past the last, every 5 more repeats it. */
const SPREES: { at: number; title: string; say: string }[] = [
  { at: 3, title: 'ON ICE', say: 'On ice!' },
  { at: 5, title: 'SNOWTACULAR', say: 'Snowtacular!' },
  { at: 8, title: 'UNFREEZABLE', say: 'Unfreezable!' },
  { at: 10, title: 'AVALANCHE', say: 'Avalanche!' },
];

/** The spree milestone reached at exactly this count (index into SPREES), or -1. */
export function spreeMilestone(count: number): number {
  const exact = SPREES.findIndex((s) => s.at === count);
  if (exact >= 0) return exact;
  const last = SPREES[SPREES.length - 1];
  return count > last.at && (count - last.at) % 5 === 0 ? SPREES.length - 1 : -1;
}

/** The milestone name for a spree of this length (the highest reached), or null below the first. */
export function spreeName(count: number): string | null {
  let name: string | null = null;
  for (const s of SPREES) if (count >= s.at) name = s.title;
  return name;
}

export class Streaks {
  /** Our current multi-freeze count and when our last freeze was. */
  multi = 0;
  private lastFreezeAt = -Infinity;
  /** Freezes since last frozen, per player (ME included). */
  private readonly sprees = new Map<string, number>();
  private firstFrostDone = false;

  /** Our own spree. */
  get spree() {
    return this.sprees.get(ME) ?? 0;
  }

  /** A new match: everything starts over. */
  reset() {
    this.multi = 0;
    this.lastFreezeAt = -Infinity;
    this.sprees.clear();
    this.firstFrostDone = false;
  }

  /** A player left: forget their spree. */
  forget(id: string) {
    this.sprees.delete(id);
  }

  /** Any freeze in the match. Returns the splashes this client should show, in order. */
  freeze(e: FreezeEvent): Splash[] {
    const out: Splash[] = [];
    const first = !this.firstFrostDone;
    this.firstFrostDone = true;
    const victimSpree = this.sprees.get(e.victim) ?? 0;
    this.sprees.delete(e.victim);
    const spree = (this.sprees.get(e.by) ?? 0) + 1;
    this.sprees.set(e.by, spree);

    if (e.victim === ME) {
      this.multi = 0;
      this.lastFreezeAt = -Infinity;
    }

    if (e.by === ME) {
      this.multi = e.now - this.lastFreezeAt <= MULTI_WINDOW ? this.multi + 1 : 1;
      this.lastFreezeAt = e.now;
      const step = MULTI[Math.min(this.multi, MULTI.length - 1)];
      const level = Math.min(this.multi, 5) - 1 + (this.multi > 1 ? 1 : 0);
      if (first) {
        out.push({ channel: 'multi', tier: 1, level: 2, title: 'FIRST FROST', sub: `froze ${e.victimName}`, say: 'First frost!', size: 'big' });
      } else {
        const big = this.multi > 1;
        out.push({
          channel: 'multi',
          tier: this.multi,
          level,
          title: step.title,
          sub: big ? `${this.multi} in ${MULTI_WINDOW}s · froze ${e.victimName}` : e.victimName,
          say: step.say,
          size: big ? 'big' : 'mid',
        });
      }
      if (victimSpree >= ICEBREAKER_MIN) {
        out.push({
          channel: 'icebreaker',
          tier: victimSpree,
          level: 3,
          title: 'ICEBREAKER',
          sub: `ended ${e.victimName}'s ${spreeName(victimSpree)?.toLowerCase()} run`,
          say: 'Icebreaker!',
          size: 'big',
        });
      }
      const milestone = spreeMilestone(spree);
      if (milestone >= 0) {
        const s = SPREES[milestone];
        out.push({ channel: 'spree', tier: spree, level: 2 + milestone, title: s.title, sub: `${spree} freezes, no thaw`, say: s.say, size: 'big' });
      }
      return out;
    }

    // Someone else's freeze: First Frost and their sprees, as small banners
    if (first) {
      const victim = e.victim === ME ? 'you' : e.victimName;
      out.push({ channel: 'first', tier: 1, level: 1, title: 'FIRST FROST', sub: `${e.byName} froze ${victim}`, say: 'First frost!', size: 'small' });
    }
    const milestone = spreeMilestone(spree);
    if (milestone >= 0) {
      const s = SPREES[milestone];
      out.push({
        channel: `spree:${e.by}`,
        tier: spree,
        level: 1,
        title: s.title,
        sub: `${e.byName} is ${s.title.toLowerCase()} · ${spree} in a row`,
        say: null,
        size: 'small',
      });
    }
    return out;
  }
}

/** Most splashes waiting at once; the oldest small ones go first when it's full. */
export const QUEUE_MAX = 4;

/**
 * Splashes waiting to be shown, one at a time. A higher tier replaces a pending (or showing) lower one in the
 * same channel, and our own splashes go ahead of other players' banners.
 */
export class SplashQueue {
  current: Splash | null = null;
  pending: Splash[] = [];

  /** Queues a splash. Returns true when it supersedes the one showing, which should end now. */
  push(s: Splash): boolean {
    const same = (p: Splash) => p.channel === s.channel;
    if (this.pending.some((p) => same(p) && p.tier > s.tier)) return false;
    this.pending = this.pending.filter((p) => !(same(p) && p.tier <= s.tier));
    const supersedes = !!this.current && same(this.current) && s.tier > this.current.tier;
    if (supersedes) this.pending.unshift(s);
    else if (s.size !== 'small') {
      // Ahead of other players' banners, behind our own earlier splashes
      const at = this.pending.findIndex((p) => p.size === 'small');
      this.pending.splice(at < 0 ? this.pending.length : at, 0, s);
    } else this.pending.push(s);
    while (this.pending.length > QUEUE_MAX) {
      const small = this.pending.findIndex((p) => p.size === 'small' && p !== s);
      this.pending.splice(small >= 0 ? small : 0, 1);
    }
    return supersedes;
  }

  /** The current splash is done: the next one to show, if any. */
  next(): Splash | null {
    this.current = this.pending.shift() ?? null;
    return this.current;
  }

  clear() {
    this.current = null;
    this.pending = [];
  }
}
