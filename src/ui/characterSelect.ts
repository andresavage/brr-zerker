import { CARDS } from '../content/characters';
import type { Outfit } from '../content/cosmetics';
import { characterThumbnail } from '../render/characters/thumbnails';
import { CHARACTER_KINDS, type CharacterKind, isCharacterKind } from '../sim/characters';
import { loadWardrobe, outfitFor, saveWardrobe, type Wardrobe } from './loadout';
import { createLocker } from './locker';

const CHARACTER_KEY = 'brr-zerker.character';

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

/**
 * Character picker cards on the click-to-play screen, plus a Customize button that opens the locker (skins,
 * hats, chest items, spinning preview). Clicking a card never starts the game.
 */
export class CharacterSelect {
  kind: CharacterKind;
  onChange?: (kind: CharacterKind, outfit: Outfit) => void;

  private wardrobe: Wardrobe = loadWardrobe();
  private readonly buttons = new Map<CharacterKind, HTMLButtonElement>();
  private readonly pictures = new Map<CharacterKind, HTMLElement>();
  private readonly locker = createLocker({
    onChange: (kind, wardrobe) => {
      this.wardrobe = structuredClone(wardrobe);
      saveWardrobe(this.wardrobe);
      const changedKind = kind !== this.kind;
      this.kind = kind;
      if (changedKind) this.save();
      this.render();
      this.onChange?.(this.kind, this.outfit);
    },
    onClose: () => this.customize.focus({ preventScroll: true }),
  });
  private readonly customize = document.createElement('button');

  /** What the chosen character is wearing. */
  get outfit(): Outfit {
    return outfitFor(this.wardrobe, this.kind);
  }

  constructor(container: HTMLElement) {
    this.kind = initialCharacter();
    // Remember a first visit's random pick, but not a one-off ?character= override
    if (!new URLSearchParams(location.search).has('character')) this.save();

    const cards = document.createElement('div');
    cards.className = 'character-cards';
    cards.setAttribute('role', 'radiogroup');
    cards.setAttribute('aria-label', 'Choose your character');
    for (const kind of CHARACTER_KINDS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'character-card';
      button.setAttribute('role', 'radio');
      const picture = document.createElement('span');
      picture.className = 'character-picture';
      const name = document.createElement('strong');
      name.textContent = CARDS[kind].name;
      button.append(picture, name);
      button.addEventListener('click', (e) => {
        this.select(kind);
        // Drop focus after a mouse click so Space (jump) can't re-trigger the button later
        if (e.detail > 0) button.blur();
      });
      cards.append(button);
      this.buttons.set(kind, button);
      this.pictures.set(kind, picture);
    }

    this.customize.type = 'button';
    this.customize.className = 'character-customize';
    this.customize.textContent = 'Customize';
    this.customize.addEventListener('click', () => this.locker.open(this.kind, this.wardrobe));

    container.append(cards, this.customize);
    this.render();
  }

  select(kind: CharacterKind) {
    if (kind === this.kind) return;
    this.kind = kind;
    this.save();
    this.render();
    this.onChange?.(kind, this.outfit);
  }

  private render() {
    for (const [kind, button] of this.buttons) {
      const selected = kind === this.kind;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-checked', String(selected));
      const url = characterThumbnail(kind, outfitFor(this.wardrobe, kind));
      const picture = this.pictures.get(kind)!;
      picture.innerHTML = url ? `<img src="${url}" alt="" draggable="false">` : CARDS[kind].icon;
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
