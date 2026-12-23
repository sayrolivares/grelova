/* core/main.js — wiring: the metronome, the tuner, then the switch between them (the
   metronome opens first). Switching tools stops the one being left (js/metronome/ui.js, js/tuner/ui.js). */
(function () {
  MN.i18n.start();                      // translate the page from here on (js/core/i18n.js)
  const store = new MN.Store();
  const engine = new MN.Engine(store);
  MN.ui.init(store, engine);
  let tuner = null;
  const ensureTuner = () => {
    if (!tuner) tuner = MN.tunerUI.init({ appStore: store, toast: MN.toast });
    return tuner;
  };
  /* Keep the console/test API lazy without initializing the hidden tuner at startup. */
  Object.defineProperty(window, 'tuner', {
    configurable: true, enumerable: true,
    get: ensureTuner,
    set: (value) => { tuner = value; },
  });
  MN.views.init({ beforeShow: (view) => { if (view === 'tuner') ensureTuner(); } });
  window.metronome = { store, engine };   // handy for the console
})();
