import './theme.css';

export interface Overlay {
  readonly el: HTMLElement;
  readonly visible: boolean;
  show(): void;
  hide(): void;
}

/** A full-screen menu layer that fades in and out. */
export function createOverlay(className: string, html: string, startVisible: boolean): Overlay {
  const el = document.createElement('div');
  el.className = `ui-overlay ${className}`;
  el.innerHTML = html;
  el.hidden = !startVisible;
  document.body.appendChild(el);

  let visible = startVisible;
  return {
    el,
    get visible() {
      return visible;
    },
    show() {
      visible = true;
      el.hidden = false;
      el.classList.add('is-leaving');
      // Next frame, so the fade-in actually animates.
      requestAnimationFrame(() => el.classList.remove('is-leaving'));
    },
    hide() {
      visible = false;
      el.classList.add('is-leaving');
      // Hide after the fade; the timeout covers reduced motion (no transitionend).
      setTimeout(() => {
        if (!visible) el.hidden = true;
      }, 260);
    },
  };
}
