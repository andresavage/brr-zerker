import { renderCharacterThumbnails } from '../render/characters/thumbnails';
import { CHARACTER_KINDS, type CharacterKind, isCharacterKind } from '../sim/characters';

const CHARACTER_KEY = 'brr-zerker.character';
const THUMBNAIL_SCARF = 0xe8453c;

const CARDS: Record<CharacterKind, { name: string; flavor: string; icon: string }> = {
  penguin: { name: 'Penguin', flavor: 'Small, quick and slippery. Gone before you can aim.', icon: '🐧' },
  polarBear: { name: 'Polar Bear', flavor: 'Big, tough and hits the ground hard.', icon: '🐻‍❄️' },
  snowman: { name: 'Snowman', flavor: 'Packs on snow from every hit it takes.', icon: '⛄' },
};

/** The remembered character, overridable with ?character= in the URL. A first visit gets a random one. */
function initialCharacter(): CharacterKind {
  const fromUrl = new URLSearchParams(location.search).get('character');
  if (isCharacterKind(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem(CHARACTER_KEY);
    if (isCharacterKind(saved)) return saved;
  } catch {
    // Storage blocked (private mode); fall through to a random pick
  }
  return CHARACTER_KINDS[Math.floor(Math.random() * CHARACTER_KINDS.length)];
}

/** Character picker cards on the click-to-play screen. Clicking a card never starts the game. */
export class CharacterSelect {
  kind: CharacterKind;
  onChange?: (kind: CharacterKind) => void;

  private readonly buttons = new Map<CharacterKind, HTMLButtonElement>();

  constructor(container: HTMLElement) {
    this.kind = initialCharacter();
    // Remember a first visit's random pick, but not a one-off ?character= override
    if (!new URLSearchParams(location.search).has('character')) this.save();

    const thumbnails = renderCharacterThumbnails(192, 216, THUMBNAIL_SCARF);
    container.setAttribute('role', 'radiogroup');
    container.setAttribute('aria-label', 'Choose your character');
    for (const kind of CHARACTER_KINDS) {
      const card = CARDS[kind];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'character-card';
      button.setAttribute('role', 'radio');

      const picture = thumbnails ? document.createElement('img') : document.createElement('span');
      picture.className = 'character-picture';
      if (picture instanceof HTMLImageElement) {
        picture.src = thumbnails![kind];
        picture.alt = '';
      } else {
        picture.textContent = card.icon;
      }
      const name = document.createElement('strong');
      name.textContent = card.name;
      const flavor = document.createElement('span');
      flavor.className = 'character-flavor';
      flavor.textContent = card.flavor;
      button.append(picture, name, flavor);

      button.addEventListener('click', (e) => {
        this.select(kind);
        // Drop focus after a mouse click so Space (jump) can't re-trigger the button later
        if (e.detail > 0) button.blur();
      });
      container.append(button);
      this.buttons.set(kind, button);
    }
    this.render();
  }

  select(kind: CharacterKind) {
    if (kind === this.kind) return;
    this.kind = kind;
    this.save();
    this.render();
    this.onChange?.(kind);
  }

  private render() {
    for (const [kind, button] of this.buttons) {
      const selected = kind === this.kind;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-checked', String(selected));
    }
  }

  private save() {
    try {
      localStorage.setItem(CHARACTER_KEY, this.kind);
    } catch {
      // Storage blocked; the choice just won't be remembered
    }
  }
}
