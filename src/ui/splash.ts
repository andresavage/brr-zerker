import './splash.css';
import { type Splash, SplashQueue } from '../sim/streaks';

/** Seconds a splash holds after slamming in, by size; shorter when more are waiting. */
const HOLD = { big: 1.2, mid: 0.85, small: 1.5 } as const;
const HOLD_HURRY = 0.7;
/** The slam-in and the shatter (s); the next splash starts partway through the shatter. */
const IN = 0.3;
const OUT = 0.5;
const GAP = 0.2;
/** Where the shards of a shattering title fly (x, y in em; rotation in deg). */
const PIECES = 3;

/**
 * [streaks] Kill-splash style banners for freeze streaks: icy text that slams in over a snowflake burst, holds,
 * then shatters. One at a time from a SplashQueue; onShow plays the sound for each as it appears.
 */
export class SplashView {
  readonly queue = new SplashQueue();
  /** Called as each splash appears (stinger and announcer). */
  onShow?: (splash: Splash) => void;
  /** Called when a showing splash is cut short by a higher tier. */
  onCut?: () => void;

  private readonly root = document.createElement('div');
  private showing: HTMLElement | null = null;
  private holdTimer: ReturnType<typeof setTimeout> | undefined;
  private nextTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(parent: HTMLElement) {
    this.root.id = 'splash';
    this.root.setAttribute('aria-live', 'polite');
    parent.append(this.root);
  }

  show(splashes: Splash[]) {
    for (const splash of splashes) if (this.queue.push(splash)) this.cut();
    if (!this.showing && this.nextTimer === undefined) this.advance();
  }

  /** A new match: drop everything. */
  clear() {
    clearTimeout(this.holdTimer);
    clearTimeout(this.nextTimer);
    this.nextTimer = undefined;
    this.queue.clear();
    this.showing = null;
    this.root.replaceChildren();
  }

  private advance() {
    this.nextTimer = undefined;
    const splash = this.queue.next();
    if (!splash) return;
    const el = render(splash);
    this.root.append(el);
    this.showing = el;
    this.onShow?.(splash);
    const hold = this.queue.pending.length ? HOLD_HURRY : HOLD[splash.size];
    this.holdTimer = setTimeout(() => this.leave(false), (IN + hold) * 1000);
  }

  private leave(fast: boolean) {
    clearTimeout(this.holdTimer);
    const el = this.showing;
    if (!el) return;
    this.showing = null;
    this.queue.current = null;
    el.classList.add('out');
    if (fast) el.classList.add('fast');
    setTimeout(() => el.remove(), (fast ? OUT / 2 : OUT) * 1000 + 50);
    this.nextTimer = setTimeout(() => this.advance(), (fast ? 0.05 : GAP) * 1000);
  }

  private cut() {
    if (!this.showing) return;
    this.onCut?.();
    this.leave(true);
  }
}

function render(splash: Splash): HTMLElement {
  const el = document.createElement('div');
  el.className = `splash size-${splash.size} lvl-${splash.level}`;

  const fx = div('splash-fx');
  fx.append(div('splash-rays'), snowflake());
  const shards = splash.size === 'small' ? 0 : 6 + splash.level * 2;
  for (let i = 0; i < shards; i++) {
    const shard = div('splash-shard');
    shard.style.setProperty('--a', `${(360 / shards) * i + (Math.random() - 0.5) * 20}deg`);
    shard.style.setProperty('--d', `${1.3 + Math.random() * 0.9 + splash.level * 0.12}em`);
    shard.style.setProperty('--s', `${0.6 + Math.random() * 0.6}`);
    fx.append(shard);
  }

  const title = div('splash-title');
  title.append(word(splash.title, 'whole'));
  for (let i = 0; i < PIECES; i++) title.append(word(splash.title, `piece p${i}`));

  const sub = div('splash-sub');
  sub.textContent = splash.sub;

  const body = div('splash-body');
  body.append(fx, title, sub);
  el.append(body);
  return el;
}

/** The title as a dark frosty outline under an icy gradient fill. */
function word(text: string, className: string) {
  const el = document.createElement('span');
  el.className = className;
  const stroke = document.createElement('span');
  stroke.className = 'stroke';
  stroke.textContent = text;
  const fill = document.createElement('span');
  fill.className = 'fill';
  fill.textContent = text;
  el.append(stroke, fill);
  return el;
}

function snowflake() {
  const flake = div('splash-flake');
  for (let i = 0; i < 3; i++) flake.append(document.createElement('b'));
  return flake;
}

function div(className: string) {
  const el = document.createElement('div');
  el.className = className;
  return el;
}
