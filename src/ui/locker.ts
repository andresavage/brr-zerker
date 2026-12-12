import './locker.css';
import './lockerCompact.css';
import type { CharacterKind } from '../sim/characters';
import { outfitFor, type Wardrobe } from './loadout';
import { charsHTML, infoHTML, optionsHTML, tabsHTML, type Tab } from './lockerView';
import { createOverlay } from './overlay';
import { createPreview } from './preview3d';

export interface LockerOptions {
  /** Called on every pick, so the choice is saved and other players see it straight away. */
  onChange(kind: CharacterKind, wardrobe: Wardrobe): void;
  onClose(): void;
}

export interface Locker {
  readonly visible: boolean;
  open(kind: CharacterKind, wardrobe: Wardrobe): void;
  close(): void;
}

const HTML = `
  <header class="locker-top">
    <h1 class="locker-heading">Locker</h1>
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
      <button type="button" class="ui-btn ui-btn-primary locker-done" data-action="done">Done</button>
    </section>
  </div>
`;

/** Full-screen character and cosmetics picker with a spinning 3D preview. */
export function createLocker(opts: LockerOptions): Locker {
  const overlay = createOverlay('locker', HTML, false);
  const { el } = overlay;
  const $ = (sel: string) => el.querySelector<HTMLElement>(sel)!;
  const info = $('.locker-info');
  const chars = $('.locker-chars');
  const tabs = $('.locker-tabs');
  const options = $('.locker-options');
  const done = $('.locker-done');
  const preview = createPreview($('.locker-portrait'));

  let kind: CharacterKind = 'snowman';
  let wardrobe: Wardrobe = { skins: {}, hat: 'none', neck: 'none' };
  let tab: Tab = 'skin';

  function render() {
    info.innerHTML = infoHTML(kind);
    chars.innerHTML = charsHTML(kind, wardrobe);
    tabs.innerHTML = tabsHTML(tab);
    options.innerHTML = optionsHTML(tab, kind, wardrobe);
    preview.show(kind, outfitFor(wardrobe, kind));
  }

  // Re-render, then put focus back on the control that was used (keyboard users).
  function change(fn: () => void, focus: string, notify = true) {
    fn();
    if (notify) opts.onChange(kind, wardrobe);
    render();
    el.querySelector<HTMLElement>(focus)?.focus();
  }

  function close() {
    overlay.hide();
    preview.stop();
    // Drop focus so Space (jump) can't press a locker button once play starts
    (document.activeElement as HTMLElement | null)?.blur();
    opts.onClose();
  }

  el.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-char],[data-tab],[data-option],[data-action]');
    if (!t) return;
    const { char, tab: nextTab, option, action } = t.dataset;
    if (char) change(() => (kind = char as CharacterKind), `[data-char="${char}"]`);
    else if (nextTab) change(() => (tab = nextTab as Tab), `[data-tab="${nextTab}"]`, false);
    else if (option) {
      change(() => {
        if (tab === 'skin') wardrobe.skins[kind] = option;
        else wardrobe[tab] = option;
      }, `[data-option="${option}"]`);
    } else if (action === 'done') close();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.visible) close();
  });

  return {
    get visible() {
      return overlay.visible;
    },
    open(k, w) {
      kind = k;
      wardrobe = structuredClone(w);
      render();
      overlay.show();
      preview.start();
      done.focus();
    },
    close,
  };
}
