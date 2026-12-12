// How each character is presented: names, blurbs and skins (SPEC §6, §10).
// Gameplay stats live in sim/ once characters play differently.

import type { CharacterKind } from '../sim/characters';

/** Colours a model uses. What each slot paints is up to the model (see render/characters). */
export interface Skin {
  id: string;
  name: string;
  body: string; // main colour: feathers, fur, snow or coat
  belly: string; // secondary: belly, snout, coal, shirt
  accent: string; // details: beak, straps, carrot, boots
  fur: string; // the big fur pelts and collars
}

export interface CharacterCard {
  name: string;
  flavor: string;
  /** Shown if WebGL can't render a picture. */
  icon: string;
  skins: Skin[];
}

export const CARDS: Record<CharacterKind, CharacterCard> = {
  penguin: {
    name: 'Penguin',
    flavor: 'Small, quick and slippery. Hard to hit.',
    icon: '🐧',
    skins: [
      { id: 'classic', name: 'Classic', body: '#1f2933', belly: '#eef1f4', accent: '#e8a33a', fur: '#7a5a40' },
      { id: 'emperor', name: 'Emperor', body: '#18222c', belly: '#f6ead0', accent: '#f2b632', fur: '#d9cdb4' },
      { id: 'raider', name: 'Raider', body: '#2a2f3a', belly: '#c9ccd2', accent: '#d0542c', fur: '#2b2522' },
    ],
  },
  polarBear: {
    name: 'Polar Bear',
    flavor: 'Big, tough and hits the ground hard.',
    icon: '🐻‍❄️',
    skins: [
      { id: 'polar', name: 'Polar', body: '#efebe1', belly: '#faf7f0', accent: '#4e3323', fur: '#6b4b34' },
      { id: 'grizzly', name: 'Grizzly', body: '#7a5034', belly: '#b08560', accent: '#2e1d12', fur: '#2a221d' },
      { id: 'glacier', name: 'Glacier', body: '#cfe2ee', belly: '#eef6fb', accent: '#34506a', fur: '#f3f1ea' },
    ],
  },
  snowman: {
    name: 'Snowman',
    flavor: 'Packs on snow from every hit it takes.',
    icon: '⛄',
    skins: [
      { id: 'classic', name: 'Classic', body: '#f4f7fa', belly: '#1b2024', accent: '#e0702a', fur: '#5c4330' },
      { id: 'coal', name: 'Coal', body: '#e4eaee', belly: '#0e1114', accent: '#c4502a', fur: '#24201d' },
      { id: 'slush', name: 'Slush', body: '#cddde6', belly: '#2f4252', accent: '#e6b02a', fur: '#8a7a66' },
    ],
  },
  // Fur-trapper crew: long fur coats, huge collars. Names are placeholders.
  flint: {
    name: 'Flint',
    flavor: 'Fur trapper. Built like a woodstove.',
    icon: '🧔',
    skins: [
      { id: 'timber', name: 'Timber', body: '#5e4030', belly: '#d8c9b0', accent: '#3a2a1e', fur: '#9a8670' },
      { id: 'blackbear', name: 'Black bear', body: '#26211e', belly: '#7a2626', accent: '#1a1512', fur: '#1c1917' },
      { id: 'snowfox', name: 'Snow fox', body: '#e6e1d8', belly: '#2e2b28', accent: '#4a3a2c', fur: '#fbfaf6' },
    ],
  },
  pelt: {
    name: 'Pelt',
    flavor: 'Fur trapper. Knows every trail.',
    icon: '🧑',
    skins: [
      { id: 'redfox', name: 'Red fox', body: '#7e3620', belly: '#e3d3bb', accent: '#2f2219', fur: '#c27a40' },
      { id: 'greywolf', name: 'Grey wolf', body: '#474e56', belly: '#cfd3d6', accent: '#23272b', fur: '#a9adb1' },
      { id: 'sable', name: 'Sable', body: '#3a281c', belly: '#c8b089', accent: '#1d140e', fur: '#6e4c30' },
    ],
  },
  ridge: {
    name: 'Ridge',
    flavor: 'Fur trapper. Light on the snow.',
    icon: '🧑‍🦱',
    skins: [
      { id: 'coyote', name: 'Coyote', body: '#94704c', belly: '#efe6d6', accent: '#3b2b1f', fur: '#d4c0a0' },
      { id: 'midnight', name: 'Midnight', body: '#1e2330', belly: '#a33b2e', accent: '#14171f', fur: '#5b606c' },
      { id: 'lynx', name: 'Lynx', body: '#75644f', belly: '#e0d6c4', accent: '#2c241b', fur: '#cdbda4' },
    ],
  },
};

export function getSkin(kind: CharacterKind, skinId: string | undefined): Skin {
  const { skins } = CARDS[kind];
  return skins.find((s) => s.id === skinId) ?? skins[0];
}
