import './locker.css';
import './lockerCompact.css';
import type { CharacterId } from '../content/characters';
import { createOverlay, type Overlay } from './overlay';
import { loadLoadout, saveLoadout, type Loadout } from './loadout';
import { charsHTML, infoHTML, lookOf, optionsHTML, tabsHTML, type Tab } from './lockerView';
import { createPreview } from './preview3d';

export type LockerMode = 'play' | 'edit';

export interface LockerOptions {
  onBack(): void;
  onReady(loadout: Loadout): void;
}

export interface Locker extends Overlay {
  open(mode: LockerMode): void;
  readonly loadout: Loadout;
}

const HTML = `
  <header class="locker-top">
    <button type="button" class="ui-btn locker-back" data-action="back">‹ Back</button>
    <h1 class="locker-heading">Choose your character</h1>
  </header>
  <div class="locker-main">
    <section class="locker-stage ui-panel">
      <div class="locker-portrait" title="Drag to turn"></div>
      <div class="locker-info" aria-live="polite"></div>
    </section>
    <section class="locker-side">
      <div class="locker-chars" role="radiogroup" aria-label="Character"></div>
      <div class="locker-custom ui-panel">
        <div class="locker-tabs" role="tablist" aria-label="Customize"></div>
        <div class="locker-options" role="tabpanel"></div>
      </div>
      <button type="button" class="ui-btn ui-btn-primary locker-ready" data-action="ready">Ready!</button>
    </section>
  </div>
`;

export function createLocker(opts: LockerOptions): Locker {
  const overlay = createOverlay('locker', HTML, false);
  const { el } = overlay;
  const $ = (sel: string) => el.querySelector<HTMLElement>(sel)!;
  const info = $('.locker-info');
  const preview = createPreview($('.locker-portrait'));
  const chars = $('.locker-chars');
  const tabs = $('.locker-tabs');
  const options = $('.locker-options');
  const ready = $('.locker-ready');
  const back = $('.locker-back');

  const loadout = loadLoadout();
  let tab: Tab = 'skin';
  let mode: LockerMode = 'play';

  function render() {
    info.innerHTML = infoHTML(loadout);
    preview.setLook(lookOf(loadout));
    chars.innerHTML = charsHTML(loadout);
    tabs.innerHTML = tabsHTML(tab);
    options.innerHTML = optionsHTML(tab, loadout);
  }

  // Re-render, then put focus back on the control that was used (keyboard users).
  function change(fn: () => void, focus: string) {
    fn();
    saveLoadout(loadout);
    render();
    el.querySelector<HTMLElement>(focus)?.focus();
  }

  el.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-char],[data-tab],[data-option],[data-action]');
    if (!t) return;
    const { char, tab: nextTab, option, action } = t.dataset;

    if (char) change(() => (loadout.character = char as CharacterId), `[data-char="${char}"]`);
    else if (nextTab) change(() => (tab = nextTab as Tab), `[data-tab="${nextTab}"]`);
    else if (option) {
      change(() => {
        if (tab === 'skin') loadout.skins[loadout.character] = option;
        else loadout[tab] = option;
      }, `[data-option="${option}"]`);
    } else if (action === 'back') opts.onBack();
    else if (action === 'ready') {
      if (mode === 'play') opts.onReady(loadout);
      else opts.onBack();
    }
  });

  return {
    el,
    loadout,
    get visible() {
      return overlay.visible;
    },
    show: overlay.show,
    hide() {
      overlay.hide();
      preview.stop();
    },
    open(m) {
      mode = m;
      tab = m === 'edit' ? 'hat' : 'skin';
      ready.textContent = m === 'play' ? 'Ready!' : 'Done';
      back.hidden = m === 'edit';
      render();
      overlay.show();
      preview.start();
      ready.focus();
    },
  };
}
