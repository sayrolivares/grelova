/* core/views.js — the start screen and the two tools, Tuner and Metronome.
   The first visit opens the start screen, which asks which tool to use. The choice is
   kept in this browser (localStorage), so later visits open that tool straight away; the
   logo leads back to the start screen. #tuner, #metronome and #home in the address (or a
   home-screen shortcut) open that screen instead.

   Other modules hear about switches through a window event:
     window.addEventListener('mn:view', (e) => e.detail.view)   // 'home' | 'tuner' | 'metronome' */
(function (root) {
  const MN = (root.MN = root.MN || {});
  const VIEWS = ['home', 'tuner', 'metronome'];
  const START = 'metronome.v1.start';
  const fromHash = () => location.hash.slice(1);
  let current = null;

  function show(view, opts = {}) {
    if (!VIEWS.includes(view)) view = 'home';
    if (view === current && !opts.force) return;
    current = view;
    for (const sec of document.querySelectorAll('.view[data-view]')) sec.hidden = sec.dataset.view !== view;
    for (const b of document.querySelectorAll('[data-view-btn]')) {
      if (b.dataset.viewBtn === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    document.body.dataset.view = view;
    if (fromHash() !== view && history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#' + view);
    if (opts.scroll !== false) root.scrollTo(0, 0);
    root.dispatchEvent(new CustomEvent('mn:view', { detail: { view } }));
  }

  function init() {
    for (const b of document.querySelectorAll('[data-view-btn]')) {
      b.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;   // let "open in new tab" work
        e.preventDefault();
        if (b.hasAttribute('data-start')) MN.storage.set(START, b.dataset.viewBtn);         // picked on the start screen: remember it
        show(b.dataset.viewBtn);
      });
    }
    root.addEventListener('hashchange', () => show(fromHash()));
    const saved = MN.storage.get(START);
    show(VIEWS.includes(fromHash()) ? fromHash() : VIEWS.includes(saved) ? saved : 'home', { force: true, scroll: false });
  }

  MN.views = { init, show, get current() { return current; }, VIEWS };
})(window);
