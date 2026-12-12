export type AccountView =
  /** Still checking the session: show nothing rather than flicker. */
  | { kind: 'loading' }
  /** `canLogin` is false when Auth0 isn't configured: coins are counted locally and the login UI stays hidden. */
  | { kind: 'guest'; coins: number; canLogin: boolean }
  /** `coins` is null until the API has answered. */
  | { kind: 'user'; name: string; coins: number | null };

const COIN = '\u{1FA99}';

/**
 * Two bits of DOM, created here so index.html stays untouched:
 * a panel in the click-to-play overlay (login / name, coins, logout) and a coin counter in the HUD.
 */
export class AccountWidget {
  onLogin?: () => void;
  onLogout?: () => void;

  private readonly panel = document.createElement('div');
  private readonly counter = document.createElement('div');

  constructor() {
    this.panel.id = 'account-panel';
    this.panel.className = 'account-panel';
    this.panel.hidden = true;
    const overlay = document.querySelector('#overlay');
    const cta = overlay?.querySelector('.cta');
    if (cta) cta.after(this.panel);
    else overlay?.append(this.panel);
    // The overlay lets clicks through to the canvas, which starts pointer lock. Keep clicks here for the panel.
    for (const type of ['click', 'mousedown', 'pointerdown'] as const) {
      this.panel.addEventListener(type, (e) => e.stopPropagation());
    }

    this.counter.id = 'coins';
    this.counter.className = 'account-coins';
    this.counter.hidden = true;
    document.querySelector('#hud')?.append(this.counter);
  }

  render(view: AccountView) {
    this.panel.replaceChildren();
    this.counter.replaceChildren();

    if (view.kind === 'loading') {
      this.panel.hidden = true;
      this.counter.hidden = true;
      return;
    }

    this.counter.hidden = false;
    if (view.kind === 'guest') {
      this.counter.append(`${COIN} ${view.coins}`);
      if (view.canLogin) this.counter.append(small(' (not saved)'));

      this.panel.hidden = !view.canLogin;
      this.panel.append(button('Log in to save progress', () => this.onLogin?.()));
      if (view.coins > 0) this.panel.append(span(`${COIN} ${view.coins} not saved yet`, 'account-note'));
      return;
    }

    const coins = view.coins === null ? '…' : String(view.coins);
    this.counter.append(`${COIN} ${coins}`);
    this.panel.hidden = false;
    this.panel.append(
      span(view.name, 'account-name'),
      span('·', 'account-dot'),
      span(`${COIN} ${coins}`),
      span('·', 'account-dot'),
      button('Log out', () => this.onLogout?.(), 'account-link'),
    );
  }
}

function span(text: string, className?: string) {
  const el = document.createElement('span');
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

function small(text: string) {
  const el = document.createElement('small');
  el.textContent = text;
  return el;
}

function button(text: string, onClick: () => void, className?: string) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = text;
  if (className) el.className = className;
  el.addEventListener('click', onClick);
  return el;
}
