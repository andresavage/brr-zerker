import './startScreen.css';

const NAME_KEY = 'brr-zerker:name';
const NAME_MAX = 16;

const ADJECTIVES = ['Frosty', 'Chilly', 'Icy', 'Slushy', 'Blizzard', 'Frozen', 'Snowy', 'Brisk'];
const NOUNS = ['Penguin', 'Bear', 'Snowman', 'Flake', 'Yeti', 'Walrus', 'Puffin', 'Icicle'];

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function randomName(): string {
  return `${pick(ADJECTIVES)}${pick(NOUNS)}${Math.floor(Math.random() * 90 + 10)}`;
}

// Storage can be blocked (private mode, embeds); the menu still works without it.
function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) || randomName();
  } catch {
    return randomName();
  }
}

function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* ignore */
  }
}

export interface StartScreenOptions {
  onPlay(name: string): void;
}

export interface StartScreen {
  show(): void;
  hide(): void;
  readonly visible: boolean;
}

export function createStartScreen(root: HTMLElement, opts: StartScreenOptions): StartScreen {
  const el = document.createElement('div');
  el.className = 'start-screen';
  el.innerHTML = `
    <div class="start-card">
      <h1 class="start-title" aria-label="Brr-zerker">
        <span class="start-title-brr">Brr</span><span class="start-title-dash">-</span><span class="start-title-zerker">zerker</span>
      </h1>
      <p class="start-tagline">Strafe. Jump. Freeze 'em all.</p>

      <form class="start-form" novalidate>
        <label class="start-name">
          <span class="start-label">Your name</span>
          <span class="start-name-row">
            <input name="name" type="text" maxlength="${NAME_MAX}" autocomplete="nickname" spellcheck="false" />
            <button type="button" class="start-icon-btn" data-action="reroll" aria-label="Random name" title="Random name">🎲</button>
          </span>
        </label>

        <button type="submit" class="start-btn start-btn-primary">Play</button>

        <div class="start-secondary">
          <button type="button" class="start-btn" disabled>Party<span class="start-soon">soon</span></button>
          <button type="button" class="start-btn" disabled>Locker<span class="start-soon">soon</span></button>
          <button type="button" class="start-btn" disabled>Settings<span class="start-soon">soon</span></button>
        </div>
      </form>
    </div>
    <p class="start-footer">Press <kbd>Enter</kbd> to play · <kbd>Esc</kbd> returns here</p>
  `;
  root.appendChild(el);

  const form = el.querySelector<HTMLFormElement>('.start-form')!;
  const input = el.querySelector<HTMLInputElement>('input[name="name"]')!;
  const reroll = el.querySelector<HTMLButtonElement>('[data-action="reroll"]')!;

  const playBtn = el.querySelector<HTMLButtonElement>('.start-btn-primary')!;
  input.value = loadName();
  // Focus Play so Enter starts the game (the name field submits on Enter too).
  playBtn.focus();

  reroll.addEventListener('click', () => {
    input.value = randomName();
    input.focus();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = input.value.trim().slice(0, NAME_MAX) || randomName();
    input.value = name;
    saveName(name);
    screen.hide();
    opts.onPlay(name);
  });

  let visible = true;
  const screen: StartScreen = {
    show() {
      visible = true;
      el.hidden = false;
      requestAnimationFrame(() => {
        el.classList.remove('is-leaving');
        playBtn.focus();
      });
    },
    hide() {
      visible = false;
      el.classList.add('is-leaving');
      // Wait for the fade so it doesn't pop; fall back if transitions are off.
      const done = () => {
        if (!visible) el.hidden = true;
      };
      el.addEventListener('transitionend', done, { once: true });
      setTimeout(done, 400);
    },
    get visible() {
      return visible;
    },
  };
  return screen;
}
