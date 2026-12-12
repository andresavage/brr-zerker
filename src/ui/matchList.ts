import './matchList.css';
import type { Listing } from '../net/lobby';
import { createOverlay, type Overlay } from './overlay';

export interface MatchListOptions {
  /** Live matches from the lobby, and whether it is still too early to say there are none. */
  matches(): { listings: Listing[]; searching: boolean; current: string | null };
  onJoin(room: string): void;
  onCreate(): void;
  onBack(): void;
}

const HTML = `
  <div class="matches-card">
    <header class="matches-top">
      <button type="button" class="ui-btn" data-action="back">‹ Back</button>
      <h1 class="matches-heading">Matches</h1>
    </header>
    <section class="matches-panel ui-panel">
      <ul class="matches-list" aria-live="polite"></ul>
      <p class="matches-empty"></p>
    </section>
    <button type="button" class="ui-btn ui-btn-primary" data-action="create">Create match</button>
  </div>
`;

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** The match list: live matches with their host and player count, a Join button each, and Create match. */
export function createMatchList(opts: MatchListOptions): Overlay {
  const overlay = createOverlay('matches', HTML, false);
  const { el } = overlay;
  const list = el.querySelector<HTMLElement>('.matches-list')!;
  const empty = el.querySelector<HTMLElement>('.matches-empty')!;
  let timer: ReturnType<typeof setInterval> | undefined;
  let shown = '';

  function render() {
    const { listings, searching, current } = opts.matches();
    const html = listings
      .map((l) => {
        const full = l.players >= l.max;
        const here = l.room === current;
        const action = here
          ? `<span class="matches-here">You're here</span>`
          : `<button type="button" class="ui-btn" data-join="${escape(l.room)}" ${full ? 'disabled' : ''}>${full ? 'Full' : 'Join'}</button>`;
        return `<li class="matches-row">
          <span class="matches-host">${escape(l.hostName)}'s match</span>
          <span class="matches-count">${l.players}/${l.max}</span>
          ${action}
        </li>`;
      })
      .join('');
    // Only touch the DOM when something changed, so focus and hover survive the refresh
    if (html !== shown) list.innerHTML = shown = html;
    empty.hidden = listings.length > 0;
    empty.textContent = searching ? 'Looking for matches…' : 'No matches yet: create one!';
  }

  el.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-join],[data-action]');
    if (!t) return;
    if (t.dataset.join) opts.onJoin(t.dataset.join);
    else if (t.dataset.action === 'create') opts.onCreate();
    else if (t.dataset.action === 'back') opts.onBack();
  });

  return {
    el,
    get visible() {
      return overlay.visible;
    },
    show() {
      shown = '';
      render();
      overlay.show();
      clearInterval(timer);
      timer = setInterval(render, 500);
      el.querySelector<HTMLElement>('[data-join]:not(:disabled), [data-action="create"]')?.focus();
    },
    hide() {
      clearInterval(timer);
      overlay.hide();
    },
  };
}
