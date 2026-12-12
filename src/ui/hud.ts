import { FrozenScreen } from './frozenScreen'; // [santa]

const FEED_SECONDS = 5;
const FEED_MAX = 5;

/** HTML overlay: crosshair, speedometer, frame rate, hit feed, and the click-to-play screen. */
export class Hud {
  private readonly speed = document.querySelector<HTMLElement>('#speed')!;
  private readonly fps = document.querySelector<HTMLElement>('#fps')!;
  private readonly overlay = document.querySelector<HTMLElement>('#overlay')!;
  private readonly crosshair = document.querySelector<HTMLElement>('#crosshair')!;
  private readonly feedList = document.querySelector<HTMLElement>('#feed')!;
  private readonly hits = document.querySelector<HTMLElement>('#hits')!;
  private readonly vignette = document.querySelector<HTMLElement>('#vignette')!;
  private readonly playerCount = document.querySelector<HTMLElement>('#player-count')!;
  private readonly health = document.querySelector<HTMLElement>('#health')!;
  private readonly healthFill = document.querySelector<HTMLElement>('#health-fill')!;
  private readonly scoreboard = document.querySelector<HTMLElement>('#scoreboard')!;
  /** Overheal (temporary health above max), drawn over the normal fill. */
  private readonly healthOver = document.createElement('div');
  /** Snowman "Packed ×N" indicator with a timer bar. */
  private readonly pack = document.createElement('div');
  private readonly packLabel = document.createElement('span');
  private readonly packTimer = document.createElement('div');
  /** Active ability readiness (Penguin Belly Slide, Bear Ground Slam). */
  private readonly ability = document.createElement('div');
  private abilityShown = '';
  // [abilityanim] label text, cooldown bar fraction, "not in the air" hint, Belly Slide speed lines
  private readonly abilityLabel = document.createElement('span');
  private abilityFraction = -1;
  private abilityCooling = false;
  private readonly abilityHintEl = document.createElement('div');
  private abilityHintTimer = 0;
  private readonly speedLines = document.createElement('div');
  private speedLinesShown = -1;
  private maxHealth = 100;
  private shownHealth = Number.NaN;
  private packStacks = 0;
  private packTimerShown = -1;
  private inviteLink = location.href;
  private frames = 0;
  private elapsed = 0;

  private readonly root = document.querySelector<HTMLElement>('#hud')!;
  /** [santa] The crying-Santa screen while you're frozen (replaces the old #frozen banner, which stays hidden). */
  private readonly frozenScreen = new FrozenScreen(this.root);

  constructor() {
    this.healthOver.id = 'health-over';
    this.health.append(this.healthOver);
    this.pack.id = 'pack';
    this.pack.hidden = true;
    this.packLabel.className = 'pack-label';
    this.packTimer.className = 'pack-timer';
    const track = document.createElement('div');
    track.className = 'pack-track';
    track.append(this.packTimer);
    this.pack.append(this.packLabel, track);
    this.root.append(this.pack);
    this.ability.id = 'ability';
    this.ability.hidden = true;
    this.root.append(this.ability);
    // [abilityanim]
    this.ability.append(this.abilityLabel);
    this.abilityHintEl.id = 'ability-hint';
    this.abilityHintEl.hidden = true;
    this.speedLines.id = 'speed-lines';
    this.root.append(this.abilityHintEl, this.speedLines);
  }

  /** [abilityanim] A short hint by the ability label, e.g. "Only in the air". */
  abilityHint(text: string) {
    this.abilityHintEl.textContent = text;
    this.abilityHintEl.hidden = false;
    this.flash(this.abilityHintEl, 'show');
    clearTimeout(this.abilityHintTimer);
    this.abilityHintTimer = window.setTimeout(() => (this.abilityHintEl.hidden = true), 1400);
  }

  /** [abilityanim] Belly Slide speed lines and snow at the screen edges, 0 (off) to 1. */
  setSpeedLines(amount: number) {
    const shown = Math.round(amount * 50) / 50;
    if (shown === this.speedLinesShown) return;
    this.speedLinesShown = shown;
    this.speedLines.style.opacity = String(shown);
    this.speedLines.classList.toggle('on', shown > 0);
  }

  /** The in-game HUD hides behind the start screen and locker. */
  setVisible(visible: boolean) {
    this.root.hidden = !visible;
  }

  setLocked(locked: boolean) {
    this.overlay.hidden = locked;
  }

  showRoom(roomId: string, link: string) {
    this.inviteLink = link;
    document.querySelector('#room-id')!.textContent = roomId;
    const invite = document.querySelector<HTMLButtonElement>('#invite')!;
    // Called again on every match switch, so replace the handler rather than stacking listeners
    invite.onclick = () => this.copyInvite(invite);
    this.setPlayerCount(1);
  }

  /** Copies the room link (the page URL) so friends land in the same match. */
  async copyInvite(button: HTMLButtonElement) {
    try {
      await navigator.clipboard.writeText(this.inviteLink);
      button.textContent = 'Link copied!';
    } catch {
      // Clipboard needs a secure context; fall back to letting the player copy it by hand
      window.prompt('Copy this invite link', this.inviteLink);
    }
  }

  setPlayerCount(count: number) {
    this.playerCount.textContent = count === 1 ? 'just you so far' : `${count} players`;
  }

  feed(message: string) {
    const item = document.createElement('div');
    item.textContent = message;
    this.feedList.prepend(item);
    while (this.feedList.children.length > FEED_MAX) this.feedList.lastElementChild!.remove();
    setTimeout(() => item.remove(), FEED_SECONDS * 1000);
  }

  hitConfirmed(total: number) {
    this.hits.textContent = `Hits: ${total}`;
    this.flash(this.crosshair, 'hit');
  }

  hurt() {
    this.flash(this.vignette, 'show');
  }

  /** The bar is scaled to the character's max health; anything above max shows as overheal. */
  setHealth(health: number, max = this.maxHealth) {
    if (health === this.shownHealth && max === this.maxHealth) return;
    this.shownHealth = health;
    this.maxHealth = max;
    this.health.dataset.value = String(Math.round(health));
    this.healthFill.style.width = `${Math.max(0, Math.min(1, health / max)) * 100}%`;
    this.healthOver.style.width = `${Math.max(0, Math.min(1, (health - max) / max)) * 100}%`;
  }

  /** "E · Belly Slide" when ready, seconds left on cooldown; also relabels the touch Ability button. Hidden without one. */
  setAbility(name: string | null, cooldown: number, total = 0) {
    const seconds = Math.ceil(cooldown);
    // [abilityanim] the bar under the label refills over the cooldown; a flash when it's ready again
    const fraction = name && total > 0 ? Math.round(Math.min(1, cooldown / total) * 100) / 100 : 0;
    if (fraction !== this.abilityFraction) {
      this.abilityFraction = fraction;
      this.ability.style.setProperty('--cd', String(fraction));
    }
    if (this.abilityCooling && cooldown <= 0 && name) this.flash(this.ability, 'ready');
    this.abilityCooling = cooldown > 0;
    const key = name ? `${name}|${seconds}` : '';
    if (key === this.abilityShown) return;
    this.abilityShown = key;
    this.ability.hidden = !name;
    this.ability.classList.toggle('cooling', seconds > 0);
    this.abilityLabel.textContent = name ? (seconds > 0 ? `${name} · ${seconds}s` : `E · ${name}`) : ''; // [abilityanim] label span keeps the bar
    const button = document.querySelector<HTMLElement>('.touch-ability');
    if (button) {
      button.style.display = name ? '' : 'none';
      button.style.opacity = seconds > 0 ? '0.45' : '';
      button.textContent = seconds > 0 ? `${seconds}s` : (name?.split(' ').pop() ?? '');
    }
  }

  /** Snowman Snowpack: "Packed ×N" with a timer bar, flashing on each new stack. Hidden at 0 stacks. */
  setPack(stacks: number, fraction: number) {
    if (stacks !== this.packStacks) {
      this.pack.hidden = stacks === 0;
      this.packLabel.textContent = `Packed ×${stacks}`;
      if (stacks > this.packStacks) this.flash(this.pack, 'gain');
      this.packStacks = stacks;
    }
    // Quantised so the bar isn't restyled every frame for invisible changes
    const timer = Math.round(fraction * 200) / 200;
    if (timer !== this.packTimerShown) {
      this.packTimerShown = timer;
      this.packTimer.style.transform = `scaleX(${timer})`;
    }
  }

  showFrozen(by: string) {
    this.frozenScreen.show(by); // [santa]
  }

  hideFrozen() {
    this.frozenScreen.hide(); // [santa]
  }

  setScores(rows: { name: string; score: number; me: boolean }[]) {
    this.scoreboard.replaceChildren(
      ...rows.map((row) => {
        const item = document.createElement('div');
        item.className = row.me ? 'me' : '';
        item.textContent = `${row.name} · ${row.score}`;
        return item;
      }),
    );
  }

  update(dt: number, horizontalSpeed: number) {
    this.speed.textContent = `${horizontalSpeed.toFixed(1)} m/s`;
    this.frames++;
    this.elapsed += dt;
    if (this.elapsed >= 0.5) {
      this.fps.textContent = `${Math.round(this.frames / this.elapsed)} fps`;
      this.frames = 0;
      this.elapsed = 0;
    }
  }

  private flash(element: HTMLElement, className: string) {
    element.classList.remove(className);
    // Force a reflow so the CSS animation restarts on back-to-back hits
    void element.offsetWidth;
    element.classList.add(className);
  }
}
