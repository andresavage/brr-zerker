// [santa] The "you got frozen" screen: frost creeps in from the edges, a sad Santa cries in the middle, and a
// countdown says when you thaw. Shown while the local player is frozen; Hud.showFrozen / hideFrozen drive it.
// It never takes input (pointer-events: none), so the touch controls and mouse look keep working underneath.

import { COMBAT } from '../sim/combat';
import './frozenScreen.css';

/** How long the thaw-out animation runs before the screen is hidden (ms); matches frozenScreen.css. */
const THAW_MS = 380;

/** Sad Santa, drawn in a 200×220 box: droopy hat, big beard, rosy cheeks, worried brows, a wobbly frown and tears. */
const SANTA_SVG = `
<svg class="santa" viewBox="0 0 200 220" aria-hidden="true">
  <defs>
    <radialGradient id="santa-skin" cx="50%" cy="40%" r="60%">
      <stop offset="0" stop-color="#ffe0c8"/><stop offset="1" stop-color="#f4b994"/>
    </radialGradient>
    <linearGradient id="santa-hat" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e8343f"/><stop offset="1" stop-color="#b3141f"/>
    </linearGradient>
    <radialGradient id="santa-tear" cx="35%" cy="35%" r="70%">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="#bfe6ff"/><stop offset="1" stop-color="#4aa8ec"/>
    </radialGradient>
  </defs>

  <!-- Beard, behind the face: one big white cloud -->
  <g class="santa-beard" fill="#ffffff" stroke="#d8e6f0" stroke-width="2">
    <path d="M44 112 C34 140 42 170 62 188 C74 200 86 212 100 214 C114 212 126 200 138 188 C158 170 166 140 156 112 Z"/>
    <circle cx="52" cy="150" r="16"/><circle cx="148" cy="150" r="16"/>
    <circle cx="66" cy="182" r="17"/><circle cx="134" cy="182" r="17"/>
    <circle cx="100" cy="198" r="19"/>
  </g>
  <path d="M46 120 C40 150 56 186 100 208 C144 186 160 150 154 120 Z" fill="#ffffff"/>

  <!-- Ears and face -->
  <circle cx="50" cy="104" r="10" fill="#f4b994"/>
  <circle cx="150" cy="104" r="10" fill="#f4b994"/>
  <ellipse cx="100" cy="102" rx="48" ry="44" fill="url(#santa-skin)"/>

  <!-- Rosy cheeks -->
  <ellipse cx="68" cy="118" rx="13" ry="9" fill="#ff7d8a" opacity="0.55"/>
  <ellipse cx="132" cy="118" rx="13" ry="9" fill="#ff7d8a" opacity="0.55"/>

  <!-- Worried brows: inner ends up, outer ends drooping -->
  <g class="santa-brows">
  <g fill="none" stroke="#b9cddd" stroke-width="12" stroke-linecap="round">
    <path d="M61 92 Q72 81 88 78"/>
    <path d="M139 92 Q128 81 112 78"/>
  </g>
  <g fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round">
    <path d="M61 92 Q72 81 88 78"/>
    <path d="M139 92 Q128 81 112 78"/>
  </g>
  </g>

  <!-- Watery eyes looking down, with a pool of tears on the lower lids -->
  <g class="santa-eyes">
    <ellipse cx="78" cy="98" rx="8" ry="10" fill="#22303d"/>
    <ellipse cx="122" cy="98" rx="8" ry="10" fill="#22303d"/>
    <circle cx="81" cy="94" r="3.4" fill="#ffffff"/>
    <circle cx="125" cy="94" r="3.4" fill="#ffffff"/>
    <circle cx="75" cy="101" r="1.6" fill="#ffffff"/>
    <circle cx="119" cy="101" r="1.6" fill="#ffffff"/>
  </g>
  <g fill="none" stroke="#8fd0ff" stroke-width="3" stroke-linecap="round" opacity="0.9">
    <path d="M68 108 Q78 113 88 108"/>
    <path d="M112 108 Q122 113 132 108"/>
  </g>

  <!-- Tear track down the left cheek -->
  <path class="santa-track" d="M72 110 C70 120 68 128 69 138" fill="none" stroke="#a8dcff" stroke-width="4" stroke-linecap="round" opacity="0.55"/>

  <!-- Moustache, nose and the wobbly frown -->
  <g class="santa-mouth">
    <path class="santa-frown" d="M86 146 C88 141 92 138 95 140 C97 137 103 137 105 140 C108 138 112 141 114 146"
      fill="none" stroke="#7a2a2a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <g fill="#ffffff" stroke="#d8e6f0" stroke-width="2">
    <path d="M100 124 C90 118 72 120 62 132 C58 137 62 141 66 138 C76 131 90 134 100 132 Z"/>
    <path d="M100 124 C110 118 128 120 138 132 C142 137 138 141 134 138 C124 131 110 134 100 132 Z"/>
  </g>
  <ellipse cx="100" cy="118" rx="11" ry="9" fill="#f0727e"/>
  <ellipse cx="96" cy="115" rx="4" ry="2.6" fill="#ffffff" opacity="0.6"/>

  <!-- Droopy hat flopping to one side, with its fur band and pom-pom -->
  <g class="santa-hat" transform="translate(0 -10)">
    <path d="M52 70 C54 34 84 14 118 18 C146 22 166 44 174 70 C178 82 182 96 176 108 L160 100 C160 86 154 74 148 70 Z"
      fill="url(#santa-hat)"/>
    <path d="M60 46 C80 28 120 22 146 40" fill="none" stroke="#ff6b74" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
    <rect x="44" y="60" width="112" height="22" rx="11" fill="#ffffff" stroke="#d8e6f0" stroke-width="2"/>
    <g class="santa-pom">
      <circle cx="172" cy="114" r="13" fill="#ffffff" stroke="#d8e6f0" stroke-width="2"/>
    </g>
  </g>

  <!-- The big tear rolling down, and a second one welling up -->
  <path class="santa-tear big" d="M0 -14 C5 -5 9 0 9 5 A9 9 0 0 1 -9 5 C-9 0 -5 -5 0 -14 Z"
    fill="url(#santa-tear)" stroke="#2f8fd8" stroke-width="1.5"/>
  <path class="santa-tear small" d="M0 -10 C4 -4 6 0 6 3.5 A6 6 0 0 1 -6 3.5 C-6 0 -4 -4 0 -10 Z"
    fill="url(#santa-tear)" stroke="#2f8fd8" stroke-width="1.2"/>
</svg>`;

/** A six-armed ice crystal for the frosted corners. */
const CRYSTAL_SVG = `
<svg viewBox="-50 -50 100 100" aria-hidden="true">
  <g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round">
    ${[0, 60, 120, 180, 240, 300]
      .map((a) => `<g transform="rotate(${a})"><path d="M0 0 V-44 M0 -18 L-10 -28 M0 -18 L10 -28 M0 -32 L-7 -39 M0 -32 L7 -39"/></g>`)
      .join('')}
  </g>
</svg>`;

/** Where the corner crystals sit: [corner class, size scale, delay s]. */
const CRYSTALS: [string, number, number][] = [
  ['tl', 1, 0],
  ['tl2', 0.55, 0.12],
  ['tr', 0.85, 0.05],
  ['tr2', 0.5, 0.18],
  ['bl', 0.8, 0.08],
  ['bl2', 0.5, 0.2],
  ['br', 1, 0.03],
  ['br2', 0.6, 0.15],
];

export class FrozenScreen {
  private readonly root = document.createElement('div');
  private readonly byName = document.createElement('strong');
  private readonly count = document.createElement('span');
  private readonly bar = document.createElement('div');
  private shownAt = 0;
  private lastSecond = -1;
  private frame = 0;
  private thawTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(parent: HTMLElement) {
    this.root.id = 'frozen-screen';
    this.root.hidden = true;
    this.root.setAttribute('aria-live', 'polite');

    const frost = document.createElement('div');
    frost.className = 'fz-frost';
    for (const [corner, scale, delay] of CRYSTALS) {
      const crystal = document.createElement('div');
      crystal.className = `fz-crystal ${corner}`;
      crystal.style.setProperty('--s', String(scale));
      crystal.style.animationDelay = `${delay}s`;
      crystal.innerHTML = CRYSTAL_SVG;
      frost.append(crystal);
    }

    const flakes = document.createElement('div');
    flakes.className = 'fz-flakes';
    for (let i = 0; i < 7; i++) {
      const flake = document.createElement('i');
      flake.style.setProperty('--x', `${8 + i * 14}%`);
      flake.style.setProperty('--d', `${(i * 0.37) % 1.6}s`);
      flake.style.setProperty('--t', `${2.2 + (i % 3) * 0.5}s`);
      flake.textContent = '❄';
      flakes.append(flake);
    }

    const card = document.createElement('div');
    card.className = 'fz-card';
    const art = document.createElement('div');
    art.className = 'fz-santa';
    art.innerHTML = SANTA_SVG;
    const title = document.createElement('div');
    title.className = 'fz-title';
    title.append('Frozen by ', this.byName);
    const sub = document.createElement('div');
    sub.className = 'fz-sub';
    sub.append('Thawing in ', this.count);
    const track = document.createElement('div');
    track.className = 'fz-track';
    this.bar.className = 'fz-bar';
    track.append(this.bar);
    card.append(flakes, art, title, sub, track);

    this.root.append(frost, card);
    parent.append(this.root);
    // Lets test scripts show it without getting hit; stripped from production builds
    if (import.meta.env.DEV) Object.assign(window, { brrSanta: this });
  }

  show(by: string) {
    clearTimeout(this.thawTimer);
    this.byName.textContent = by;
    this.root.classList.remove('thaw');
    // Restart the CSS animations, so back-to-back freezes creep in again
    this.root.hidden = true;
    void this.root.offsetWidth;
    this.root.hidden = false;
    this.shownAt = performance.now();
    this.lastSecond = -1;
    this.tick();
  }

  hide() {
    cancelAnimationFrame(this.frame);
    if (this.root.hidden || this.root.classList.contains('thaw')) return;
    this.root.classList.add('thaw');
    this.thawTimer = setTimeout(() => {
      this.root.hidden = true;
      this.root.classList.remove('thaw');
    }, THAW_MS);
  }

  /** Counts down "2…1…" and drains the thaw bar over the freeze time. */
  private tick = () => {
    const total = COMBAT.freezeTime;
    const left = Math.max(0, total - (performance.now() - this.shownAt) / 1000);
    const second = Math.max(1, Math.ceil(left));
    if (second !== this.lastSecond) {
      this.lastSecond = second;
      this.count.textContent = `${second}…`;
      this.count.classList.remove('pop');
      void this.count.offsetWidth;
      this.count.classList.add('pop');
    }
    this.bar.style.transform = `scaleX(${left / total})`;
    if (left > 0) this.frame = requestAnimationFrame(this.tick);
  };
}
