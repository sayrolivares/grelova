/* metronome/store.js — metronome state, presets, history and the app-wide preferences, built on the
   shared settings store (js/core/settings.js). */
(function (root) {
  const MN = (root.MN = root.MN || {});
  const R = MN.rhythm, Tm = MN.timing;
  const KEY = 'metronome.v1';

  const DEFAULTS = {
    bpm: 100, maxBpm: 300, tempoNote: 'q',      // BPM counts this note value (timing.js)
    sig: { num: 4, den: 4 }, grouping: [1, 1, 1, 1],
    accents: [3, 1, 2, 1],
    subdivision: 1, subPattern: [1], feel: 'straight',
    soundAccent: 'soft-wood', soundBeat: 'soft-wood', soundSub: 'soft-click', soundPoly: 'marimba',
    masterVolume: 1.0, accentVolume: 1.0, subVolume: 0.6, polyVolume: 0.7, room: 0, muted: false,
    panBeat: 0, panSub: 0, panPoly: 0,
    countInBars: 0,
    silent: { enabled: false, play: 2, silence: 2 },
    trainer: { enabled: false, start: 60, step: 2, every: 4, target: 100 },
    progressive: { enabled: false, stages: [{ bpm: 60, seconds: 120 }, { bpm: 65, seconds: 120 }, { bpm: 70, seconds: 120 }] },
    poly: { enabled: false, against: 3 },
    timer: { enabled: false, minutes: 5, seconds: 0, notify: true },
    visual: 'full', beatView: 'circle', pendulum: false,
    theme: 'dark', palette: 'umber', lang: 'en', notation: 'auto', mode: 'simple', panel: 'rhythm', help: true,
    sessionName: '',
    /* accessibility and layout (Settings) */
    textScale: 1, stand: false, standScale: 1.4, cvd: false, leftHanded: false,
    prevPalette: 'umber',   // the palette to go back to when High contrast is switched off
    floating: false,   // the mini metronome: docked in the page, and popped out where the browser allows
  };

  const load = (k, fallback) => MN.storage.read(KEY + '.' + k, fallback);
  const save = (k, value) => MN.storage.write(KEY + '.' + k, value);

  /* Merge saved settings over defaults one level deep, rejecting values of the wrong
     type, so a settings file from an older version can never feed NaN into the audio. */
  function sanitize(saved) {
    saved = Tm.migrate(saved);
    const out = {};
    for (const k of Object.keys(DEFAULTS)) {
      const d = DEFAULTS[k], v = saved ? saved[k] : undefined;
      if (Array.isArray(d)) out[k] = Array.isArray(v) ? v.filter((x) => typeof x === 'number' && Number.isFinite(x)) : d.slice();
      else if (d && typeof d === 'object') {
        const o = {};
        for (const kk of Object.keys(d)) {
          const dv = d[kk], vv = v && typeof v === 'object' ? v[kk] : undefined;
          if (typeof dv === 'number') o[kk] = Number.isFinite(vv) ? vv : dv;
          else if (typeof dv === 'boolean') o[kk] = typeof vv === 'boolean' ? vv : dv;
          else if (Array.isArray(dv)) o[kk] = Array.isArray(vv) ? vv.filter((x) => x && Number.isFinite(x.bpm) && Number.isFinite(x.seconds)) : JSON.parse(JSON.stringify(dv));
          else o[kk] = vv === undefined ? dv : vv;
        }
        out[k] = o;
      } else if (typeof d === 'number') out[k] = Number.isFinite(v) ? v : d;
      else if (typeof d === 'boolean') out[k] = typeof v === 'boolean' ? v : d;
      else out[k] = typeof v === typeof d ? v : d;
    }
    if (!['light', 'dark', 'auto'].includes(out.theme)) out.theme = 'dark';
    if (!['full', 'minimal', 'off'].includes(out.visual)) out.visual = 'full';
    if (!['circle', 'row'].includes(out.beatView)) out.beatView = 'circle';
    if (MN.themes && !MN.themes.PALETTES.some((p) => p.id === out.palette)) out.palette = MN.themes.DEFAULT;
    if (MN.themes && (out.prevPalette === 'contrast' || !MN.themes.PALETTES.some((p) => p.id === out.prevPalette))) out.prevPalette = MN.themes.DEFAULT;
    if (MN.notation && !MN.notation.LANG_IDS.includes(out.lang)) out.lang = 'en';
    if (MN.notation && !(out.notation === 'auto' || MN.notation.SYSTEMS[out.notation])) out.notation = 'auto';
    out.masterVolume = R.clamp(out.masterVolume, 0, 2);     // 0–200 %
    if (MN.themes) { out.textScale = MN.themes.clampTo(out.textScale, MN.themes.A11Y.textScale); out.standScale = MN.themes.clampTo(out.standScale, MN.themes.A11Y.standScale); }
    out.bpm = R.clamp(Math.round(out.bpm), 20, out.maxBpm);
    if (!Tm.SUBDIVISIONS.includes(out.subdivision)) out.subdivision = 1;
    if (!Tm.NOTE[out.tempoNote]) out.tempoNote = 'q';
    out.sig = { num: R.clamp(Math.round(out.sig.num) || 4, 1, 32), den: [1, 2, 4, 8, 16, 32].includes(out.sig.den) ? out.sig.den : 4 };
    if (!Tm.validGrouping(out.grouping, out.sig.num)) out.grouping = Tm.defaultGrouping(out.sig);
    if (out.accents.length !== out.grouping.length) out.accents = Tm.defaultAccents(out.sig, out.grouping);
    return out;
  }

  class Store extends MN.SettingsStore {
    constructor() {
      super({ key: KEY + '.settings', clean: (s, prev) => (prev ? s : sanitize(s)) });   // checked on load; the UI only sets valid values
      const saved = load('settings', {});
      if (MN.notation && !saved.lang) Object.assign(this.state, MN.notation.resolvePrefs(saved));   // first run or older settings: browser language
      this.state.muted = false; // never start muted
      this.presets = load('presets', []);
      this.history = load('history', []);
      this.accentPatterns = load('accentPatterns', []);
    }
    setBpm(v, source) { this.set({ bpm: R.clamp(Math.round(v), 20, this.state.maxBpm) }, source); }
    /* A new meter brings its conventional grouping and accents and keeps the tempo exactly as
       it was, BPM and tempo note. Returns the tempo note the meter is usually counted in when
       it differs from the current one, for the interface to offer, or null. */
    setMeter(sig) {
      const s = this.state;
      if (sig.num === s.sig.num && sig.den === s.sig.den) return null;
      this.setGrouping(Tm.defaultGrouping(sig), { num: sig.num, den: sig.den });
      const rec = Tm.suggestedTempoNote(sig);
      return rec !== this.state.tempoNote ? rec : null;
    }
    setGrouping(grouping, sig = this.state.sig) { this.set({ sig, grouping, accents: Tm.defaultAccents(sig, grouping) }); }

    /* ---- presets ---- */
    presetFromState(name) {
      const s = this.state;
      const pick = ['bpm', 'tempoNote', 'sig', 'grouping', 'accents', 'subdivision', 'subPattern', 'feel', 'soundAccent', 'soundBeat', 'soundSub', 'soundPoly',
        'masterVolume', 'accentVolume', 'subVolume', 'polyVolume', 'room', 'panBeat', 'panSub', 'panPoly', 'countInBars',
        'silent', 'trainer', 'progressive', 'poly', 'timer'];
      const data = {};
      for (const k of pick) data[k] = JSON.parse(JSON.stringify(s[k]));
      return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, created: Date.now(), data };
    }
    savePreset(name) {
      const p = this.presetFromState(name || 'Untitled preset');
      this.presets.unshift(p); save('presets', this.presets); return p;
    }
    updatePreset(id) {
      const i = this.presets.findIndex((p) => p.id === id); if (i < 0) return;
      const p = this.presetFromState(this.presets[i].name); p.id = id; p.created = this.presets[i].created;
      this.presets[i] = p; save('presets', this.presets);
    }
    loadPreset(id) {
      const p = this.presets.find((x) => x.id === id); if (!p) return;
      const data = Tm.migrate(JSON.parse(JSON.stringify(p.data)));   // presets saved before 3.2 have no tempo note
      const clean = sanitize(Object.assign({}, this.state, data));
      const patch = { sessionName: p.name };
      for (const k of Object.keys(data)) patch[k] = clean[k];
      this.set(patch, 'preset');
    }
    duplicatePreset(id) {
      const p = this.presets.find((x) => x.id === id); if (!p) return;
      const c = JSON.parse(JSON.stringify(p)); c.id = Date.now().toString(36); c.name = p.name + ' copy'; c.created = Date.now();
      this.presets.unshift(c); save('presets', this.presets);
    }
    renamePreset(id, name) { const p = this.presets.find((x) => x.id === id); if (p) { p.name = name; save('presets', this.presets); } }
    deletePreset(id) { this.presets = this.presets.filter((p) => p.id !== id); save('presets', this.presets); }

    /* ---- accent patterns ---- */
    saveAccentPattern(name) {
      const s = this.state;
      this.accentPatterns.unshift({ id: Date.now().toString(36), name, beats: s.accents.length, accents: s.accents.slice() });
      save('accentPatterns', this.accentPatterns);
    }
    deleteAccentPattern(id) { this.accentPatterns = this.accentPatterns.filter((p) => p.id !== id); save('accentPatterns', this.accentPatterns); }

    /* ---- history ---- */
    addSession(entry) {
      this.history.unshift(entry);
      if (this.history.length > 200) this.history.length = 200;
      save('history', this.history);
    }
    clearHistory() { this.history = []; save('history', this.history); }
    stats() {
      const h = this.history;
      if (!h.length) return null;
      const total = h.reduce((a, s) => a + s.duration, 0);
      const dayKey = (t) => new Date(t).toDateString();
      const today = h.filter((s) => dayKey(s.date) === dayKey(Date.now())).reduce((a, s) => a + s.duration, 0);
      const days = new Set(h.map((s) => dayKey(s.date)));
      const weekAgo = Date.now() - 7 * 86400e3;
      const week = h.filter((s) => s.date > weekAgo);
      const weekDays = new Set(week.map((s) => dayKey(s.date))).size;
      const avgBpm = Math.round(h.reduce((a, s) => a + s.endBpm, 0) / h.length);
      let streak = 0; const d = new Date(); d.setHours(0, 0, 0, 0);
      while (days.has(d.toDateString())) { streak++; d.setDate(d.getDate() - 1); }
      return { sessions: h.length, total, today, avg: total / h.length, longest: Math.max(...h.map((s) => s.duration)), weekDays, avgBpm, streak };
    }
    /* "Reset all settings" is the metronome's reset: the look of the app, its language and
       the accessibility choices are kept (they live in Settings, not in the metronome). */
    reset() {
      const keep = ['theme', 'palette', 'lang', 'notation', 'mode', 'help', 'textScale', 'stand', 'standScale', 'cvd', 'leftHanded', 'floating', 'prevPalette'];
      const patch = sanitize({});
      for (const k of keep) patch[k] = this.state[k];
      this.set(patch, 'reset');
    }
  }

  MN.Store = Store;
  MN.DEFAULTS = DEFAULTS;
})(typeof window !== 'undefined' ? window : globalThis);
