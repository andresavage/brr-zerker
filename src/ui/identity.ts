const ADJECTIVES = ['Frosty', 'Chilly', 'Snowy', 'Icy', 'Fluffy', 'Slushy', 'Polar', 'Brrr'];
const CREATURES = ['Penguin', 'Bear', 'Snowman', 'Yeti', 'Walrus', 'Seal', 'Puffin', 'Fox'];
const NAME_KEY = 'brr-zerker.name';

const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];

/** A remembered random name like "Frosty Penguin", overridable with ?name= in the URL. */
export function playerName(): string {
  const fromUrl = new URLSearchParams(location.search).get('name')?.trim();
  if (fromUrl) return fromUrl.slice(0, 20);
  try {
    const saved = localStorage.getItem(NAME_KEY);
    if (saved) return saved;
    const name = `${pick(ADJECTIVES)} ${pick(CREATURES)}`;
    localStorage.setItem(NAME_KEY, name);
    return name;
  } catch {
    return `${pick(ADJECTIVES)} ${pick(CREATURES)}`;
  }
}

/** Room id from the URL hash, creating one if missing, so the page URL is the invite link. */
export function roomFromUrl(): string {
  const existing = location.hash.slice(1).replace(/[^a-z0-9-]/gi, '');
  if (existing) return existing.toLowerCase();
  const id = Math.random().toString(36).slice(2, 8);
  history.replaceState(null, '', `#${id}`);
  return id;
}

/** Stable scarf color per player. */
export function playerColor(peerId: string): number {
  let hash = 0;
  for (const char of peerId) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  const hue = Math.abs(hash) % 360;
  const rgb = [0, 8, 4].map((n) => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (0.55 - 0.45 * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  });
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}
