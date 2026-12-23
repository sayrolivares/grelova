/* core/views.js — the two tools, Tuner and Metronome. The metronome is the default view;
   #tuner and #metronome open those tools directly. There is no separate start screen.

   Other modules hear about switches through a window event:
     window.addEventListener('mn:view', (e) => e.detail.view)   // 'tuner' | 'metronome' */
(function (root) {
  const MN = (root.MN = root.MN || {});
  const VIEWS = ['tuner', 'metronome'];
  const fromHash = () => location.hash.slice(1);
  let current = null;
  let beforeShow = null;

  function show(view, opts = {}) {
    if (!VIEWS.includes(view)) view = 'metronome';
    if (view === current && !opts.force) return;
    current = view;
    for (const sec of document.querySelectorAll('.view[data-view]')) sec.hidden = sec.dataset.view !== view;
    for (const b of document.querySelectorAll('[data-view-btn]')) {
      if (b.dataset.viewBtn === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    document.body.dataset.view = view;
    if (fromHash() !== view && history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#' + view);
    if (opts.scroll !== false) root.scrollTo(0, 0);
    if (beforeShow) beforeShow(view);
    root.dispatchEvent(new CustomEvent('mn:view', { detail: { view } }));
  }

  function init(opts = {}) {
    beforeShow = opts.beforeShow || null;
    for (const b of document.querySelectorAll('[data-view-btn]')) {
      b.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;   // let "open in new tab" work
        e.preventDefault();
        show(b.dataset.viewBtn);
      });
    }
    root.addEventListener('hashchange', () => show(fromHash()));
    show(VIEWS.includes(fromHash()) ? fromHash() : 'metronome', { force: true, scroll: false });
  }

  MN.views = { init, show, get current() { return current; }, VIEWS };
})(window);
