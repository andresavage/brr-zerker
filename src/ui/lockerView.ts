// HTML for the locker's changing parts. Pure functions: loadout in, markup out.

import { CHARACTERS, getCharacter, type Character, type CharacterId } from '../content/characters';
import { HATS, NECKS, type CosmeticItem } from '../content/cosmetics';
import type { Look } from '../render/characters';
import type { Loadout } from './loadout';
import { thumbnail } from './thumbnails';

export type Tab = 'skin' | 'hat' | 'neck';

export const TABS: { id: Tab; name: string }[] = [
  { id: 'skin', name: 'Skin' },
  { id: 'hat', name: 'Hat' },
  { id: 'neck', name: 'Neck' },
];

export const lookOf = (l: Loadout, character: CharacterId = l.character): Look => ({
  character,
  skin: l.skins[character],
  hat: l.hat,
  neck: l.neck,
});

const img = (look: Look) => `<img src="${thumbnail(look)}" alt="" draggable="false">`;

export function infoHTML(l: Loadout): string {
  const c = getCharacter(l.character);
  return `
    <h2 class="locker-name">${c.name}</h2>
    <p class="locker-role">${c.role}</p>
    ${statsHTML(c)}
    <p class="locker-ability"><b>${c.ability.name}</b> <span class="locker-kind">${c.ability.kind}</span><br>${c.ability.text}</p>`;
}

function statsHTML(c: Character): string {
  const pct = Math.round((c.speed - 1) * 100);
  const rows = [
    ['Health', c.health / 120, String(c.health)],
    ['Speed', (c.speed - 0.8) / 0.3, pct === 0 ? 'Base' : `${pct > 0 ? '+' : ''}${pct}%`],
    ['Size', c.size / 3, ['Small', 'Medium', 'Large'][c.size - 1]],
  ] as const;
  return `<dl class="locker-stats">${rows
    .map(
      ([label, fill, value]) => `
      <div><dt>${label}</dt><dd><span class="locker-bar"><i style="width:${Math.round(fill * 100)}%"></i></span>${value}</dd></div>`,
    )
    .join('')}</dl>`;
}

export function charsHTML(l: Loadout): string {
  return CHARACTERS.map(
    (c) => `
    <button type="button" class="locker-tile locker-char" data-char="${c.id}"
      role="radio" aria-checked="${c.id === l.character}">
      ${img(lookOf(l, c.id))}<span>${c.name}</span>
    </button>`,
  ).join('');
}

export function tabsHTML(active: Tab): string {
  return TABS.map(
    (t) => `<button type="button" class="locker-tab" data-tab="${t.id}" role="tab" aria-selected="${t.id === active}">${t.name}</button>`,
  ).join('');
}

export function optionsHTML(tab: Tab, l: Loadout): string {
  const items: CosmeticItem[] =
    tab === 'skin' ? getCharacter(l.character).skins : tab === 'hat' ? HATS : NECKS;
  const current = tab === 'skin' ? l.skins[l.character] : l[tab];

  return items
    .map(
      (item) => `
      <button type="button" class="locker-tile" data-option="${item.id}" aria-pressed="${item.id === current}" title="${item.name}">
        ${img({ ...lookOf(l), [tab]: item.id })}<span>${item.name}</span>
      </button>`,
    )
    .join('');
}
