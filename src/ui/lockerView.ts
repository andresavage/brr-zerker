// HTML for the locker's changing parts. Pure functions: state in, markup out.

import { CARDS } from '../content/characters';
import { HATS, NECKS, type CosmeticItem, type Outfit } from '../content/cosmetics';
import { characterThumbnail } from '../render/characters/thumbnails';
import { CHARACTER_KINDS, type CharacterKind } from '../sim/characters';
import { outfitFor, type Wardrobe } from './loadout';

export type Tab = 'skin' | 'hat' | 'neck';

export const TABS: { id: Tab; name: string }[] = [
  { id: 'skin', name: 'Skin' },
  { id: 'hat', name: 'Hat' },
  { id: 'neck', name: 'Chest' },
];

/** A character picture, or its emoji if WebGL can't draw one. */
export function pictureHTML(kind: CharacterKind, outfit: Outfit): string {
  const url = characterThumbnail(kind, outfit);
  return url
    ? `<img src="${url}" alt="" draggable="false">`
    : `<span class="locker-icon" aria-hidden="true">${CARDS[kind].icon}</span>`;
}

export function infoHTML(kind: CharacterKind): string {
  const card = CARDS[kind];
  return `<h2 class="locker-name">${card.name}</h2><p class="locker-role">${card.flavor}</p>`;
}

export function charsHTML(kind: CharacterKind, wardrobe: Wardrobe): string {
  return CHARACTER_KINDS.map(
    (k) => `
    <button type="button" class="locker-tile locker-char" data-char="${k}" role="radio" aria-checked="${k === kind}">
      ${pictureHTML(k, outfitFor(wardrobe, k))}<span>${CARDS[k].name}</span>
    </button>`,
  ).join('');
}

export function tabsHTML(active: Tab): string {
  return TABS.map(
    (t) =>
      `<button type="button" class="locker-tab" data-tab="${t.id}" role="tab" aria-selected="${t.id === active}">${t.name}</button>`,
  ).join('');
}

export function optionsHTML(tab: Tab, kind: CharacterKind, wardrobe: Wardrobe): string {
  const items: CosmeticItem[] = tab === 'skin' ? CARDS[kind].skins : tab === 'hat' ? HATS : NECKS;
  const outfit = outfitFor(wardrobe, kind);
  const current = outfit[tab];
  return items
    .map(
      (item) => `
      <button type="button" class="locker-tile" data-option="${item.id}" aria-pressed="${item.id === current}" title="${item.name}">
        ${pictureHTML(kind, { ...outfit, [tab]: item.id })}<span>${item.name}</span>
      </button>`,
    )
    .join('');
}
