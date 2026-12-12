import './startScreen.css';
import { createOverlay, type Overlay } from './overlay';
import { NAME_MAX, loadName, randomName, saveName } from './playerName';

export interface StartScreenOptions {
  /** Play pressed: go to character select. */
  onPlay(name: string): void;
  /** Locker pressed: customize, then come back. */
  onLocker(): void;
  /** Party pressed: share the room link with friends. */
  onParty?(button: HTMLButtonElement): void;
}

const HTML = `
  <div class="start-card">
    <h1 class="start-title" aria-label="Brr-zerker">
      <span class="start-title-brr">Brr</span><span class="start-title-dash">-</span><span class="start-title-zerker">zerker</span>
    </h1>
    <p class="start-tagline">Strafe. Jump. Freeze 'em all.</p>

    <form class="start-form ui-panel" novalidate>
      <label class="start-name">
        <span class="ui-label">Your name</span>
        <span class="start-name-row">
          <input name="name" type="text" maxlength="${NAME_MAX}" autocomplete="nickname" spellcheck="false" />
          <button type="button" class="ui-btn start-dice" data-action="reroll" aria-label="Random name" title="Random name">🎲</button>
        </span>
      </label>

      <button type="submit" class="ui-btn ui-btn-primary">Play</button>

      <div class="start-secondary">
        <button type="button" class="ui-btn" data-action="party">Invite</button>
        <button type="button" class="ui-btn" data-action="locker">Locker</button>
        <button type="button" class="ui-btn" disabled>Settings<span class="ui-soon">soon</span></button>
      </div>
    </form>
  </div>
  <p class="start-footer">Press <kbd>Enter</kbd> to play · <kbd>Esc</kbd> returns here</p>
`;

export function createStartScreen(opts: StartScreenOptions): Overlay {
  const overlay = createOverlay('start-screen', HTML, true);
  const { el } = overlay;
  const form = el.querySelector<HTMLFormElement>('.start-form')!;
  const input = el.querySelector<HTMLInputElement>('input[name="name"]')!;
  const playBtn = el.querySelector<HTMLButtonElement>('.ui-btn-primary')!;

  input.value = loadName();
  // Focus Play so Enter starts the game (the name field submits on Enter too).
  playBtn.focus();

  el.querySelector('[data-action="reroll"]')!.addEventListener('click', () => {
    input.value = randomName();
  });

  el.querySelector('[data-action="locker"]')!.addEventListener('click', () => opts.onLocker());
  const party = el.querySelector<HTMLButtonElement>('[data-action="party"]')!;
  party.addEventListener('click', () => opts.onParty?.(party));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = input.value.trim().slice(0, NAME_MAX) || randomName();
    input.value = name;
    saveName(name);
    opts.onPlay(name);
  });

  return {
    el,
    get visible() {
      return overlay.visible;
    },
    show() {
      overlay.show();
      playBtn.focus();
    },
    hide: overlay.hide,
  };
}
