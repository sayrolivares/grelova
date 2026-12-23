/* Run: node tests/timing.test.js
   The musical model (js/metronome/timing.js and the store's meter rules): note values,
   durations, groupings, suggestions and the migration of old settings. The scheduler is
   checked against the same cases in tests/engine.test.js, the audio itself in the browser
   tests. */
const assert = require('assert');
globalThis.window = globalThis;
require('../js/core/settings.js');
require('../js/metronome/rhythm.js'); require('../js/metronome/timing.js'); require('../js/metronome/store.js');
const { timing: Tm, Store } = globalThis.MN;
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok —', name); };
const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const beatsOf = (sig, grouping, bpm, tempoNote) => Tm.layout(sig, grouping).map((b) => b.len * Tm.secondsPerQuarter(bpm, tempoNote));

t('note values in quarter notes, exact binary fractions', () => {
  const q = Object.fromEntries(Tm.NOTES.map((x) => [x.id, x.q]));
  assert.deepEqual(q, { w: 4, dh: 3, h: 2, dq: 1.5, q: 1, de: 0.75, e: 0.5, ds: 0.375, s: 0.25, t: 0.125 });
  for (const x of Tm.NOTES) assert.equal(x.q * 1024, Math.round(x.q * 1024), x.id + ' is a binary fraction');
});

t('duration(x) = (60 / BPM) × q(x) / q(tempo note)', () => {
  assert.ok(close(Tm.noteSeconds('dq', 60, 'dq'), 1));
  assert.ok(close(Tm.noteSeconds('e', 60, 'dq'), 1 / 3));
  assert.ok(close(Tm.noteSeconds('q', 60, 'q'), 1));
  assert.ok(close(Tm.noteSeconds('e', 60, 'q'), 0.5));
  assert.ok(close(Tm.noteSeconds('dq', 60, 'q'), 1.5));
  assert.ok(close(Tm.noteSeconds('h', 60, 'e'), 4));
});

t('A: 4/4, ♩ = 60 — four 1 s beats, bar 4 s', () => {
  const sig = { num: 4, den: 4 }, g = Tm.defaultGrouping(sig);
  assert.deepEqual(beatsOf(sig, g, 60, 'q'), [1, 1, 1, 1]);
  assert.equal(Tm.barSeconds(sig, 60, 'q'), 4);
});

t('B: 6/8, ♩. = 60 — two 1 s beats of three eighths, bar 2 s', () => {
  const sig = { num: 6, den: 8 }, g = Tm.defaultGrouping(sig);
  assert.deepEqual(g, [3, 3]);
  assert.deepEqual(beatsOf(sig, g, 60, 'dq'), [1, 1]);
  assert.equal(Tm.pulsesIn(g[0], 0), 3);                       // "pulses": the eighths of each beat
  assert.ok(close(Tm.noteSeconds('e', 60, 'dq'), 1 / 3));
  assert.equal(Tm.barSeconds(sig, 60, 'dq'), 2);
});

t('C: 6/8, ♪ = 60 counted in six — six 1 s beats, bar 6 s', () => {
  const sig = { num: 6, den: 8 }, g = [1, 1, 1, 1, 1, 1];
  assert.ok(Tm.groupingOptions(sig).some((x) => x.join() === g.join()), 'six is offered');
  assert.deepEqual(beatsOf(sig, g, 60, 'e'), [1, 1, 1, 1, 1, 1]);
  assert.equal(Tm.barSeconds(sig, 60, 'e'), 6);
});

t('D: 12/8, ♩. = 60 — four 1 s beats, twelve eighths, bar 4 s', () => {
  const sig = { num: 12, den: 8 }, g = Tm.defaultGrouping(sig);
  assert.deepEqual(beatsOf(sig, g, 60, 'dq'), [1, 1, 1, 1]);
  assert.equal(g.reduce((a, k) => a + Tm.pulsesIn(k, 0), 0), 12);
  assert.equal(Tm.barSeconds(sig, 60, 'dq'), 4);
});

t('E: 12/8, ♩ = 60 — ♩ 1 s, ♩. 1.5 s, four dotted-quarter beats, bar 6 s', () => {
  const sig = { num: 12, den: 8 }, g = Tm.defaultGrouping(sig);
  assert.ok(close(Tm.noteSeconds('q', 60, 'q'), 1));
  assert.ok(close(Tm.noteSeconds('dq', 60, 'q'), 1.5));
  assert.deepEqual(beatsOf(sig, g, 60, 'q'), [1.5, 1.5, 1.5, 1.5]);
  assert.equal(Tm.barSeconds(sig, 60, 'q'), 6);
});

t('F: 4/4 ♩ = 60 → 6/8 keeps BPM and tempo note; ♩. is only suggested; bar 3 s', () => {
  const store = new Store();
  store.set({ bpm: 60, tempoNote: 'q' }); store.setMeter({ num: 4, den: 4 });
  const offered = store.setMeter({ num: 6, den: 8 });
  const s = store.get();
  assert.equal(s.bpm, 60);
  assert.equal(s.tempoNote, 'q', 'the tempo note is not silently changed');
  assert.deepEqual(s.sig, { num: 6, den: 8 });
  assert.deepEqual(s.grouping, [3, 3]);
  assert.deepEqual(s.accents, [3, 1]);
  assert.equal(offered, 'dq', 'dotted quarter is offered');
  assert.equal(Tm.barSeconds(s.sig, s.bpm, s.tempoNote), 3);   // three quarter notes at 1 s (the spec's 9 s is a slip)
  assert.deepEqual(beatsOf(s.sig, s.grouping, s.bpm, s.tempoNote), [1.5, 1.5]);
  assert.equal(store.setMeter({ num: 3, den: 4 }), null, 'nothing to offer when the tempo note already fits');
});

t('G: 4/4, tempo note → ♩. keeps BPM 60; ♩ = 2/3 s, bar 8/3 s', () => {
  const store = new Store();
  store.set({ bpm: 60, tempoNote: 'q', sig: { num: 4, den: 4 }, grouping: [1, 1, 1, 1] });
  store.set({ tempoNote: 'dq' });
  const s = store.get();
  assert.equal(s.bpm, 60);
  assert.ok(close(Tm.noteSeconds('q', s.bpm, s.tempoNote), 40 / 60));
  assert.ok(close(Tm.barSeconds(s.sig, s.bpm, s.tempoNote), 8 / 3));
  assert.equal(Tm.barSeconds(s.sig, s.bpm, s.tempoNote).toFixed(3), '2.667');
});

t('groupings: conventional reading, options, custom input', () => {
  const g = (num, den) => Tm.defaultGrouping({ num, den }).join('+');
  assert.equal(g(4, 4), '1+1+1+1'); assert.equal(g(5, 4), '1+1+1+1+1'); assert.equal(g(2, 2), '1+1');
  assert.equal(g(6, 8), '3+3'); assert.equal(g(9, 8), '3+3+3'); assert.equal(g(12, 8), '3+3+3+3');
  assert.equal(g(5, 8), '3+2'); assert.equal(g(7, 8), '2+2+3'); assert.equal(g(8, 8), '3+3+2'); assert.equal(g(10, 8), '3+3+2+2'); assert.equal(g(11, 8), '3+3+3+2');
  assert.equal(g(3, 8), '1+1+1');
  const opts = (num, den) => Tm.groupingOptions({ num, den }).map((x) => x.join('+'));
  assert.deepEqual(opts(6, 8), ['3+3', '1+1+1+1+1+1', '2+2+2', '6']);
  assert.deepEqual(opts(7, 8), ['2+2+3', '2+3+2', '3+2+2', '1+1+1+1+1+1+1']);
  assert.deepEqual(opts(4, 4), ['1+1+1+1', '2+2', '4']);
  assert.deepEqual(opts(5, 4), ['1+1+1+1+1']);                 // no single note lasts five quarters
  assert.deepEqual(Tm.parseGrouping('2+2+3', 7), [2, 2, 3]);
  assert.deepEqual(Tm.parseGrouping(' 3 3 2 ', 8), [3, 3, 2]);
  assert.equal(Tm.parseGrouping('2+2', 7), null);
  assert.equal(Tm.parseGrouping('2+0+5', 7), null);
});

t('uneven beats are as long as their notes: 7/8 (2+2+3) at ♪ = 120', () => {
  assert.deepEqual(beatsOf({ num: 7, den: 8 }, [2, 2, 3], 120, 'e'), [1, 1, 1.5]);
});

t('suggested tempo notes', () => {
  const sug = (num, den) => Tm.suggestedTempoNote({ num, den });
  assert.equal(sug(4, 4), 'q'); assert.equal(sug(2, 2), 'h'); assert.equal(sug(6, 8), 'dq'); assert.equal(sug(12, 8), 'dq');
  assert.equal(sug(7, 8), 'e'); assert.equal(sug(3, 8), 'e'); assert.equal(sug(6, 16), 'de');
});

t('default accents: strong first beat; medium where the conventional beats start', () => {
  const a = (num, den, g) => Tm.defaultAccents({ num, den }, g || Tm.defaultGrouping({ num, den }));
  assert.deepEqual(a(4, 4), [3, 1, 2, 1]);
  assert.deepEqual(a(6, 8, [1, 1, 1, 1, 1, 1]), [3, 1, 1, 2, 1, 1]);
  assert.deepEqual(a(12, 8, new Array(12).fill(1)), [3, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1]);
  assert.deepEqual(a(12, 8), [3, 1, 2, 1]);
  assert.deepEqual(a(7, 8, new Array(7).fill(1)), [3, 1, 2, 1, 2, 1, 1]);
  assert.deepEqual(a(5, 4), [3, 1, 1, 2, 1]);
});

t('subdivision offsets: tuplets 2–8, feels on even counts only', () => {
  for (const k of [2, 3, 4, 5, 6, 7, 8]) assert.deepEqual(Tm.subOffsets(k, 'straight'), Array.from({ length: k }, (_, i) => i / k));
  assert.ok(close(Tm.subOffsets(2, 'swing')[1], 2 / 3));
  assert.ok(close(Tm.subOffsets(3, 'swing')[1], 1 / 3));
  for (const k of [1, 2, 3, 4, 5, 6, 7, 8]) for (const f of ['straight', 'swing', 'shuffle', 'dotted']) {
    const o = Tm.subOffsets(k, f);
    assert.equal(o.length, k); assert.equal(o[0], 0);
    for (let i = 1; i < k; i++) assert.ok(o[i] > o[i - 1] && o[i] < 1);
  }
});

t('settings saved before 3.2 sound exactly as before', () => {
  const store = new Store();
  const load = (data) => { store.presets = [{ id: 'p', name: 'p', data }]; store.loadPreset('p'); return store.get(); };
  let s = load({ bpm: 60, sig: { num: 6, den: 8, compound: true }, accents: [3, 1] });
  assert.deepEqual([s.tempoNote, s.grouping.join('+'), s.accents.join()], ['dq', '3+3', '3,1']);
  assert.equal(Tm.barSeconds(s.sig, s.bpm, s.tempoNote), 2);
  s = load({ bpm: 60, sig: { num: 6, den: 8, compound: false }, accents: [3, 1, 1, 2, 1, 1] });
  assert.deepEqual([s.tempoNote, s.grouping.length, Tm.barSeconds(s.sig, s.bpm, s.tempoNote)], ['e', 6, 6]);
  s = load({ bpm: 90, sig: { num: 2, den: 2, compound: true }, accents: [3, 1] });
  assert.deepEqual([s.tempoNote, s.grouping.join('+')], ['h', '1+1']);
  s = load({ bpm: 90, sig: { num: 7, den: 8 }, tempoNote: 'q', grouping: [9, 9], accents: [3] });   // damaged: repaired
  assert.deepEqual([s.tempoNote, s.grouping.join('+'), s.accents.length], ['q', '2+2+3', 3]);
});

console.log(`\n${n} timing tests passed`);
