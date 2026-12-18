/* core/themes.js — colour palettes, each with a light and a dark version. Loaded in <head> so
   the saved theme is applied before the first paint (no flash). The CSS for every palette
   is generated from this one table; components only use the tokens (var(--accent) …). */
(function (root) {
  const MN = (root.MN = root.MN || {});

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toHex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  const lum = (h) => { const [r, g, b] = hex(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  /* The house palette. Every colour of the four themes below is one of these, or a tint of
     one (mixed with another of them or with white). */
  const C = {
    umber: '#846024', indigo: '#183c54', mustard: '#ccc078', coldGrey: '#608080', sienna: '#b09050', straw: '#e4e4a8',
    ice: '#9cc0cc', charcoal: '#302020', walnut: '#604020', payne: '#3c546c', black: '#180000', teal: '#001818', white: '#ffffff',
  };
  /* Neutral greys carry the page: the background, cards, lines and text have no hue, so the
     theme's colours stand out flat and unshaded, each used as it is. */
  const DARK = { bg: '#161616', surface: '#202020', surface2: '#2c2c2c', line: '#363636', lineStrong: '#4f4f4f', text: '#f4f4f4', muted: '#a8a8a8', faint: '#7c7c7c' };
  const LIGHT = { bg: '#f0f0f0', surface: '#ffffff', surface2: '#e6e6e6', line: '#dcdcdc', lineStrong: '#bdbdbd', text: '#141414', muted: '#545454', faint: '#7a7a7a' };
  /* Two themes, named after their accent, each in light and dark. Besides the grey page,
     every theme has three colours from the house palette, never tinted: accent (everything
     you press: buttons, sliders, switches, the selected choice, the beat that sounds),
     second (emphasis: strong beats, the accent pattern, in-tune) and third (rhythmic detail:
     subdivisions, the polyrhythm, the pendulum). `ok` is the tuner's "in tune" colour. */
  const PALETTES = [
    { id: 'umber', name: 'Umber', blurb: 'Raw umber on grey',
      light: { ...LIGHT, accent: C.umber, accentInk: C.white, second: C.charcoal, third: C.coldGrey, ok: C.coldGrey, danger: C.walnut },
      dark: { ...DARK, accent: C.umber, accentInk: C.white, second: C.straw, third: C.ice, ok: C.ice, danger: C.sienna } },
    { id: 'blue', name: 'Blue', blurb: 'Ice blue in dark, indigo in light',
      light: { ...LIGHT, accent: C.indigo, accentInk: C.white, second: C.teal, third: C.umber, ok: C.umber, danger: C.walnut },
      dark: { ...DARK, accent: C.ice, accentInk: '#161616', second: C.mustard, third: C.umber, ok: C.mustard, danger: C.sienna } },
    /* High contrast: pure black and white, strong borders, every colour well above WCAG AAA
       for text. Borders are drawn thicker in this palette (css/styles.css). */
    { id: 'contrast', name: 'High contrast', blurb: 'Black, white and bold borders',
      light: { bg: '#ffffff', surface: '#ffffff', surface2: '#ececec', line: '#767676', lineStrong: '#111111', text: '#000000', muted: '#1f1f1f', faint: '#474747', accent: '#0033b3', accentInk: '#ffffff', poly: '#8a3a00', ok: '#00662c', danger: '#b0001e' },
      dark:  { bg: '#000000', surface: '#0b0b0b', surface2: '#1c1c1c', line: '#8f8f8f', lineStrong: '#ebebeb', text: '#ffffff', muted: '#ebebeb', faint: '#c4c4c4', accent: '#ffd60a', accentInk: '#000000', poly: '#7dd8ff', ok: '#5cf08c', danger: '#ff7676' } },
  ];
  const byId = Object.fromEntries(PALETTES.map((p) => [p.id, p]));
  const DEFAULT = 'umber';

  /* Full token set for a palette in one mode (derived values included). */
  function tokens(id, mode) {
    const p = byId[id] || byId[DEFAULT];
    const c = p[mode === 'dark' ? 'dark' : 'light'];
    const dark = mode === 'dark';
    const t = Object.assign({ ok: c.accent, second: c.accent, third: c.poly }, c);   // High contrast keeps its own two
    return Object.assign(t, {
      poly: t.third,
      secondInk: [t.bg, t.text, '#ffffff', '#000000'].reduce((a, b) => (contrast(b, t.second) > contrast(a, t.second) ? b : a)),
      tipBg: dark ? mix(c.surface2, c.text, 0.05) : c.surface,
      shadow: dark ? '0 1px 0 rgba(255,255,255,.04) inset, 0 10px 30px -18px rgba(0,0,0,.8)' : '0 1px 2px rgba(0,0,0,.04), 0 10px 30px -16px rgba(0,0,0,.18)',
      tipShadow: dark ? '0 14px 34px -12px rgba(0,0,0,.6)' : '0 12px 32px -14px rgba(0,0,0,.25)',
      scheme: dark ? 'dark' : 'light',
    });
  }
  function block(t) {
    return `--bg:${t.bg};--surface:${t.surface};--surface-2:${t.surface2};--line:${t.line};--line-strong:${t.lineStrong};` +
      `--text:${t.text};--muted:${t.muted};--faint:${t.faint};--accent:${t.accent};--accent-ink:${t.accentInk};` +
      `--second:${t.second};--second-ink:${t.secondInk};--third:${t.third};--poly:${t.poly};--ok:${t.ok};--danger:${t.danger};--shadow:${t.shadow};--tip-bg:${t.tipBg};--tip-shadow:${t.tipShadow};color-scheme:${t.scheme};`;
  }
  function css() {
    let out = `:root{${block(tokens(DEFAULT, 'light'))}}\n:root[data-theme="dark"]{${block(tokens(DEFAULT, 'dark'))}}\n`;
    for (const p of PALETTES) {
      out += `:root[data-palette="${p.id}"]{${block(tokens(p.id, 'light'))}}\n`;
      out += `:root[data-palette="${p.id}"][data-theme="dark"]{${block(tokens(p.id, 'dark'))}}\n`;
    }
    return out;
  }

  const MODES = ['light', 'dark', 'auto'];
  const mq = root.matchMedia ? root.matchMedia('(prefers-color-scheme: dark)') : null;
  const resolveMode = (mode) => (mode === 'auto' ? (mq && mq.matches ? 'dark' : 'light') : mode === 'light' ? 'light' : 'dark');
  let current = { mode: 'dark', palette: DEFAULT };

  function apply(mode, palette) {
    current = { mode: MODES.includes(mode) ? mode : 'dark', palette: byId[palette] ? palette : DEFAULT };
    const de = document.documentElement;
    const resolved = resolveMode(current.mode);
    de.dataset.theme = resolved;
    de.dataset.palette = current.palette;
    const bg = tokens(current.palette, resolved).bg;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.setAttribute('content', bg); m.removeAttribute('media'); });
  }

  /* Accessibility and layout choices that change how the page is drawn. Applied here too,
     before the first paint, so a large text size or a left-handed layout never flashes in
     at the default first. Limits are shared with the store (js/metronome/store.js). */
  const A11Y = {
    textScale: { min: 0.8, max: 1.6, step: 0.1, def: 1 },
    standScale: { min: 1.2, max: 2, step: 0.1, def: 1.4 },
  };
  const clampTo = (v, r) => (Number.isFinite(v) ? Math.min(r.max, Math.max(r.min, Math.round(v * 100) / 100)) : r.def);
  function applyA11y(s) {
    s = s || {};
    const de = document.documentElement;
    de.style.setProperty('--fs-user', String(clampTo(s.textScale, A11Y.textScale)));
    de.style.setProperty('--stand', String(clampTo(s.standScale, A11Y.standScale)));
    const flag = (name, on) => { if (on) de.setAttribute(name, ''); else de.removeAttribute(name); };
    flag('data-stand', s.stand === true);
    flag('data-cvd', s.cvd === true);
    flag('data-lefty', s.leftHanded === true);
  }

  /* Run now, in <head>: inject the palette CSS and apply the saved choice before paint. */
  if (root.document) {
    const style = document.createElement('style');
    style.id = 'palette-css';
    style.textContent = css();
    document.head.appendChild(style);
    let saved = {};
    saved = MN.storage.read('metronome.v1.settings', {}) || {};
    apply(saved.theme, saved.palette);
    applyA11y(saved);
    if (mq) {
      const onChange = () => { if (current.mode === 'auto') apply('auto', current.palette); };
      mq.addEventListener ? mq.addEventListener('change', onChange) : mq.addListener(onChange);
    }
  }

  MN.themes = { PALETTES, MODES, DEFAULT, A11Y, clampTo, tokens, css, apply, applyA11y, resolveMode, get current() { return current; } };
})(typeof window !== 'undefined' ? window : globalThis);
