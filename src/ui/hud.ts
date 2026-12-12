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
  private readonly frozen = document.querySelector<HTMLElement>('#frozen')!;
  private readonly scoreboard = document.querySelector<HTMLElement>('#scoreboard')!;
  private inviteLink = location.href;
  private frames = 0;
  private elapsed = 0;

  private readonly root = document.querySelector<HTMLElement>('#hud')!;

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

  setHealth(health: number) {
    this.health.dataset.value = String(Math.round(health));
    this.healthFill.style.width = `${Math.max(0, Math.min(100, health))}%`;
  }

  showFrozen(by: string) {
    this.frozen.textContent = `Frozen by ${by}! Thawing…`;
    this.frozen.hidden = false;
  }

  hideFrozen() {
    this.frozen.hidden = true;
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
