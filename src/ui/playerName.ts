const KEY = 'brr-zerker:name';
export const NAME_MAX = 16;

const ADJECTIVES = ['Frosty', 'Chilly', 'Icy', 'Slushy', 'Blizzard', 'Frozen', 'Snowy', 'Brisk'];
const NOUNS = ['Penguin', 'Bear', 'Snowman', 'Flake', 'Yeti', 'Walrus', 'Puffin', 'Icicle'];

const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export function randomName(): string {
  return `${pick(ADJECTIVES)}${pick(NOUNS)}${Math.floor(Math.random() * 90 + 10)}`;
}

// Storage can be blocked (private mode, embeds); names still work without it.
export function loadName(): string {
  try {
    return localStorage.getItem(KEY) || randomName();
  } catch {
    return randomName();
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(KEY, name);
  } catch {
    /* ignore */
  }
}
