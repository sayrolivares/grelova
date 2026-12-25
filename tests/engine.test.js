/* Run: node tests/engine.test.js
   Drives the real scheduler against a simulated AudioContext clock and checks what it
   schedules — no browser, no speakers. */
const assert = require('assert');

/* ---- minimal Web Audio mock ---- */
class Param { constructor(v = 0) { this.value = v; } setValueAtTime() {} linearRampToValueAtTime() {} setTargetAtTime() {} exponentialRampToValueAtTime() {} cancelScheduledValues() {} }
class Node { connect(n) { return n; } disconnect() {} }
const src = () => Object.assign(new Node(), { start() {}, stop() {}, frequency: new Param(440), type: 'sine', buffer: null });
class Ctx {
  constructor() { this.currentTime = 0; this.state = 'running'; this.sampleRate = 8000; }
  createGain() { return Object.assign(new Node(), { gain: new Param(1) }); }
  createOscillator() { return src(); }
  createBufferSource() { return src(); }
  createBiquadFilter() { return Object.assign(new Node(), { frequency: new Param(), Q: new Param(), type: '' }); }
  createDynamicsCompressor() { return Object.assign(new Node(), { threshold: new Param(), knee: new Param(), ratio: new Param(), attack: new Param(), release: new Param() }); }
  createWaveShaper() { return Object.assign(new Node(), { curve: null, oversample: 'none' }); }
  createConvolver() { return Object.assign(new Node(), { buffer: null }); }
  createStereoPanner() { return Object.assign(new Node(), { pan: new Param() }); }
  createBuffer(ch, len) { return { sampleRate: this.sampleRate, getChannelData: () => new Float32Array(len) }; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.state = 'closed'; }
}
globalThis.AudioContext = Ctx;
globalThis.window = globalThis;
require('../js/core/settings.js');
require('../js/metronome/rhythm.js'); require('../js/metronome/timing.js'); require('../js/metronome/sounds.js'); require('../js/metronome/engine.js'); require('../js/metronome/store.js');
const { Engine, Store, rhythm: R, timing: Tm } = globalThis.MN;

async function rig(settings) {
  const store = new Store();
  /* a meter without a grouping: one beat per denominator note, BPM counting quarters */
  if (settings.sig && !settings.grouping) settings = Object.assign({ grouping: new Array(settings.sig.num).fill(1) }, settings);
  store.set(Object.assign({ countInBars: 0, silent: { enabled: false, play: 1, silence: 1 }, poly: { enabled: false, against: 3 },
    trainer: { enabled: false, start: 60, step: 2, every: 4, target: 100 }, progressive: { enabled: false, stages: [] }, subdivision: 1, subPattern: [1], feel: 'straight' }, settings));
  const e = new Engine(store);
  e.startClock = () => {}; e.stopClock = () => {};
  const log = [];
  e.play = (voice, role, time, o = {}) => log.push({ role, time, voice, pitch: o.pitch || 1, vel: o.vel });
  const events = [];
  e.on((type, data) => events.push({ type, data }));
  await e.start();
  const t0 = e.cursorTime;
  const run = (seconds, step = 0.025) => { const end = e.ctx.currentTime + seconds; while (e.ctx.currentTime < end) { e.ctx.currentTime += step; e.tick(); } };
  return { e, store, log, events, run, t0 };
}
const close = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
let n = 0; const tests = [];
const t = (name, fn) => tests.push([name, fn]);

t('steady 4/4 at 120: beats exactly 0.5 s apart', async () => {
  const { log, run, e } = await rig({ bpm: 120, sig: { num: 4, den: 4 }, accents: [3, 1, 2, 1] });
  run(5); e.stop();
  const beats = log.filter((x) => x.role !== 'sub');
  for (let i = 1; i < beats.length; i++) assert.ok(close(beats[i].time - beats[i - 1].time, 0.5), 'interval ' + (beats[i].time - beats[i - 1].time));
  assert.ok(beats.length >= 9);
});

t('6/8 in dotted beats at ♩. = 60: 1 s beats, triplet pulses every 1/3 s', async () => {
  const { log, run, e } = await rig({ bpm: 60, tempoNote: 'dq', sig: { num: 6, den: 8 }, grouping: [3, 3], accents: [3, 1], subdivision: 3, subPattern: [1, 1, 1] });
  run(4); e.stop();
  const all = log.map((x) => x.time).sort((a, b) => a - b);
  for (let i = 1; i < all.length; i++) assert.ok(close(all[i] - all[i - 1], 1 / 3, 1e-6));
});

/* ---- the acceptance cases, as the scheduler plays them ----
   beats = every beat click (accent or not), downs = strong first beats, all = every click */
async function play(cfg, seconds) {
  const r = await rig(cfg);
  r.run(seconds); r.e.stop();
  const rel = (f) => r.log.filter(f).map((x) => x.time - r.t0);
  return Object.assign(r, { beats: rel((x) => x.role === 'accent' || x.role === 'beat'), downs: rel((x) => x.role === 'accent'), all: rel(() => true) });
}
const steps = (xs) => xs.slice(1).map((x, i) => x - xs[i]);
const allClose = (xs, v, what) => xs.forEach((x, i) => assert.ok(close(x, v, 1e-9), `${what} ${i}: ${x} ≠ ${v}`));
const perBar = (beats, downs) => downs.slice(0, -1).map((d, i) => beats.filter((b) => b >= d - 1e-9 && b < downs[i + 1] - 1e-9).length);
const eachBar = (beats, downs, k, what) => { const c = perBar(beats, downs); assert.ok(c.length >= 2 && c.every((x) => x === k), `${what} per bar: ${c}`); };

t('A: 4/4, ♩ = 60 → beats 1 s apart, 4 per bar, bar 4 s', async () => {
  const { beats, downs } = await play({ bpm: 60, tempoNote: 'q', sig: { num: 4, den: 4 }, accents: [3, 1, 2, 1] }, 12.1);
  allClose(steps(beats), 1, 'beat'); allClose(steps(downs), 4, 'bar');
  eachBar(beats, downs, 4, 'beats');
});
t('B: 6/8, ♩. = 60 → beats 1 s, 2 per bar, three eighths per beat, bar 2 s', async () => {
  const { beats, downs, all } = await play({ bpm: 60, tempoNote: 'dq', sig: { num: 6, den: 8 }, grouping: [3, 3], accents: [3, 1], subdivision: 0, subPattern: [1, 1, 1] }, 6.1);
  allClose(steps(beats), 1, 'beat'); allClose(steps(downs), 2, 'bar'); allClose(steps(all), 1 / 3, 'eighth');
  eachBar(beats, downs, 2, 'beats');
  eachBar(all, downs, 6, 'all');
});
t('C: 6/8, ♪ = 60 in six → beats 1 s, 6 per bar, bar 6 s', async () => {
  const { beats, downs } = await play({ bpm: 60, tempoNote: 'e', sig: { num: 6, den: 8 }, grouping: [1, 1, 1, 1, 1, 1], accents: [3, 1, 1, 2, 1, 1] }, 18.1);
  allClose(steps(beats), 1, 'beat'); allClose(steps(downs), 6, 'bar');
  eachBar(beats, downs, 6, 'beats');
});
t('D: 12/8, ♩. = 60 → beats 1 s, 4 per bar, 12 eighths per bar, bar 4 s', async () => {
  const { beats, downs, all } = await play({ bpm: 60, tempoNote: 'dq', sig: { num: 12, den: 8 }, grouping: [3, 3, 3, 3], accents: [3, 1, 2, 1], subdivision: 3, subPattern: [1, 1, 1] }, 8.1);
  allClose(steps(beats), 1, 'beat'); allClose(steps(downs), 4, 'bar');
  eachBar(beats, downs, 4, 'beats'); eachBar(all, downs, 12, 'all');
});
t('E: 12/8, ♩ = 60 → dotted-quarter beats 1.5 s, 4 per bar, bar 6 s', async () => {
  const { beats, downs, all } = await play({ bpm: 60, tempoNote: 'q', sig: { num: 12, den: 8 }, grouping: [3, 3, 3, 3], accents: [3, 1, 2, 1], subdivision: 0, subPattern: [1, 1, 1] }, 12.1);
  allClose(steps(beats), 1.5, 'beat'); allClose(steps(downs), 6, 'bar'); allClose(steps(all), 0.5, 'eighth');
  eachBar(beats, downs, 4, 'beats');
});
t('F: 4/4 ♩ = 60, meter changed to 6/8 while playing → ♩ still 60, bar 3 s', async () => {
  const r = await rig({ bpm: 60, tempoNote: 'q', sig: { num: 4, den: 4 }, accents: [3, 1, 2, 1] });
  r.run(4.5);                              // into the second bar
  const offered = r.store.setMeter({ num: 6, den: 8 });
  r.run(12); r.e.stop();
  const s = r.store.get();
  assert.deepEqual([s.bpm, s.tempoNote, offered], [60, 'q', 'dq']);
  const downs = r.log.filter((x) => x.role === 'accent').map((x) => x.time - r.t0);
  const after = downs.filter((d) => d > 5.5);
  allClose(steps(after), 3, '6/8 bar');
  const beats = r.log.filter((x) => x.role !== 'sub' && x.time - r.t0 > after[0] - 1e-9).map((x) => x.time - r.t0);
  allClose(steps(beats), 1.5, 'dotted-quarter beat');
  assert.ok(steps(r.log.map((x) => x.time)).every((d) => d > 0.99), 'no click doubled or squeezed at the change');
});
t('G: 4/4 ♩ = 60, tempo note changed to ♩. while playing → BPM stays 60, beats 2/3 s, bar 8/3 s', async () => {
  const r = await rig({ bpm: 60, tempoNote: 'q', sig: { num: 4, den: 4 }, accents: [3, 1, 2, 1] });
  r.run(2.5); r.store.set({ tempoNote: 'dq' });
  const T = r.e.ctx.currentTime + 0.025 - r.t0;            // the next scheduler tick sees the change
  r.run(8); r.e.stop();
  assert.equal(r.store.get().bpm, 60);
  const t = r.log.map((x) => x.time - r.t0), late = t.filter((x) => x > 3.5);
  allClose(steps(late), 2 / 3, 'beat');
  const downs = r.log.filter((x) => x.role === 'accent').map((x) => x.time - r.t0).filter((x) => x > 3.5);
  allClose(steps(downs), 8 / 3, 'bar');
  assert.ok(close(t[3], T + (3 - T) * (2 / 3), 1e-9), 'from the moment of the change, the rest of the beat follows the new tempo');
});
t('no drift: an hour of 7/8 (2+2+3) at ♪ = 137 with quintuplets lands exactly on the grid', async () => {
  const r = await rig({ bpm: 137, tempoNote: 'e', sig: { num: 7, den: 8 }, grouping: [2, 2, 3], accents: [3, 1, 1], subdivision: 5, subPattern: [1, 1, 1, 1, 1] });
  r.run(3600); r.e.stop();
  const bar = Tm.barSeconds({ num: 7, den: 8 }, 137, 'e');
  const downs = r.log.filter((x) => x.role === 'accent').map((x) => x.time - r.t0);
  assert.ok(downs.length > 1100);
  downs.forEach((d, m) => assert.ok(Math.abs(d - m * bar) < 1e-9, `bar ${m} off by ${d - m * bar}`));
  const spq = Tm.secondsPerQuarter(137, 'e');
  const beats = r.log.filter((x) => x.role !== 'sub').map((x) => x.time - r.t0);
  assert.ok(steps(beats).every((d) => close(d, spq, 1e-9) || close(d, 1.5 * spq, 1e-9)), 'beats are 2 or 3 eighths long');
  /* the last full bar, click by click: five equal pulses in each beat, whatever its length */
  const k = downs.length - 2, all = r.log.map((x) => x.time - r.t0).filter((x) => x >= downs[k] - 1e-9 && x < downs[k + 1] - 1e-9);
  const want = Tm.layout({ num: 7, den: 8 }, [2, 2, 3]).flatMap((b) => [0, 1, 2, 3, 4].map((i) => downs[k] + (b.start + (i / 5) * b.len) * spq));
  assert.equal(all.length, 15);
  all.forEach((x, i) => assert.ok(close(x, want[i], 1e-9), `pulse ${i} off by ${x - want[i]}`));
});
t('grouping changed mid-beat: the beat in progress finishes, nothing overlaps', async () => {
  const r = await rig({ bpm: 60, tempoNote: 'q', sig: { num: 4, den: 4 }, accents: [3, 1, 2, 1] });
  r.run(0.5); r.store.setGrouping([2, 2]); r.run(9); r.e.stop();
  const t = r.log.map((x) => x.time - r.t0);
  assert.ok(close(t[1], 1, 1e-9), 'beat 2 still comes at 1 s');
  assert.ok(steps(t).every((d) => d > 0.99));
  allClose(steps(t.slice(-3)), 2, 'half-note beats');
});

t('accents rise in pitch: strong above medium above weak, for every voice and the old warm/soft pair', async () => {
  const pairs = MN.sounds.VOICES.map((v) => [v.id, v.id]).concat([['warm-wood', 'soft-wood'], ['bell', 'soft-wood'], ['soft-wood', 'marimba']]);
  for (const [accent, beat] of pairs) {
    const { log, run, e } = await rig({ bpm: 120, sig: { num: 4, den: 4 }, accents: [3, 1, 2, 1], soundAccent: accent, soundBeat: beat });
    run(2.1); e.stop();
    const hz = (x) => MN.sounds.get(x.voice).f * x.pitch, [strong, weak, medium] = log.slice(0, 3);
    assert.ok(hz(strong) > hz(medium) && hz(medium) > hz(weak), `${accent}/${beat}: ${[strong, medium, weak].map((x) => Math.round(hz(x)))} Hz`);
    assert.ok(strong.vel > medium.vel && medium.vel > weak.vel, `${accent}/${beat}: louder with the accent`);
  }
});

t('silent bars mute beats, subdivisions AND polyrhythm for the whole bar', async () => {
  const { log, run, e, t0 } = await rig({ bpm: 120, sig: { num: 2, den: 4 }, accents: [3, 1], subdivision: 2, subPattern: [1, 1],
    silent: { enabled: true, play: 1, silence: 1 }, poly: { enabled: true, against: 3 } });
  run(8.05); e.stop();
  const bars = {};
  for (const x of log) { const b = Math.floor((x.time - t0 + 1e-6) / 1.0); (bars[b] = bars[b] || []).push(x.role); }
  for (const b of Object.keys(bars).map(Number)) {
    if (b % 2 === 1) assert.fail(`sound in silent bar ${b}: ${bars[b]}`);
    if (b < 7) {
      const c = (r) => bars[b].filter((x) => x === r).length;
      assert.deepEqual([c('accent'), c('beat'), c('sub'), c('poly')], [1, 1, 2, 3], 'bar ' + b);
    }
  }
});

t('polyrhythm pulses are evenly spaced across the bar (3 against 4)', async () => {
  const { log, run, e, t0 } = await rig({ bpm: 120, sig: { num: 4, den: 4 }, accents: [3, 1, 1, 1], poly: { enabled: true, against: 3 } });
  run(4.1); e.stop();
  const poly = log.filter((x) => x.role === 'poly').map((x) => x.time - t0);
  for (let i = 0; i < 6; i++) assert.ok(close(poly[i], i * (2 / 3)), `pulse ${i} at ${poly[i]}`);
});

t('polyrhythm follows a custom 6/4 meter and the configured tempo', async () => {
  const { log, run, e, t0 } = await rig({ bpm: 120, tempoNote: 'q', sig: { num: 6, den: 4 }, grouping: [1, 1, 1, 1, 1, 1], accents: [3, 1, 1, 1, 1, 1], poly: { enabled: true, against: 5 } });
  run(6.1); e.stop();
  const bar = Tm.barSeconds({ num: 6, den: 4 }, 120, 'q');
  assert.equal(bar, 3);
  const poly = log.filter((x) => x.role === 'poly').map((x) => x.time - t0);
  for (let i = 0; i < 10; i++) assert.ok(close(poly[i], i * (bar / 5)), `6/4 pulse ${i} at ${poly[i]}`);
  const beats = log.filter((x) => x.role === 'accent' || x.role === 'beat').map((x) => x.time - t0);
  for (let i = 1; i < 12; i++) assert.ok(close(beats[i] - beats[i - 1], 0.5), `6/4 beat ${i}`);
});

t('a faster tempo late in a slow beat loses no click', async () => {
  const r = await rig({ bpm: 30, sig: { num: 4, den: 4 }, accents: [3, 1, 1, 1] });
  r.run(1.9); r.store.set({ bpm: 300 });
  const T = r.e.ctx.currentTime + 0.025 - r.t0;
  r.run(2); r.e.stop();
  const t = r.log.map((x) => x.time - r.t0);
  assert.ok(close(t[1], T + (1 - T / 2) * 0.2, 1e-9), `next click at ${t[1]}`);   // the part of the beat left, at 0.2 s per beat
  assert.ok(steps(t.slice(1)).every((d) => close(d, 0.2, 1e-9)));
});

t('tempo change while playing: heard within the look-ahead, no overlap or skipped beat', async () => {
  const { log, run, e, store } = await rig({ bpm: 40, sig: { num: 4, den: 4 }, accents: [3, 1, 1, 1] });
  run(0.3);                              // first beat played; next one 1.5 s away
  const changeAt = e.ctx.currentTime;
  store.set({ bpm: 200 });
  run(3); e.stop();
  const times = log.map((x) => x.time);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1] + 0.2, 'beats overlap');
  const firstAfter = times.find((x) => x > changeAt);
  assert.ok(firstAfter - changeAt < 0.3 + 0.13, `new tempo took ${(firstAfter - changeAt).toFixed(2)} s`);
  const tail = times.slice(-5);
  for (let i = 1; i < tail.length; i++) assert.ok(close(tail[i] - tail[i - 1], 0.3), 'settles at 200 BPM');
});

t('a 3-second stall (window in background) causes no burst and keeps the grid', async () => {
  const { log, run, e, t0 } = await rig({ bpm: 120, sig: { num: 4, den: 4 }, accents: [3, 1, 1, 1], subdivision: 4, subPattern: [1, 1, 1, 1] });
  run(1);
  e.ctx.currentTime += 3;                 // the main thread froze for 3 s
  const resumeAt = e.ctx.currentTime;
  const before = log.length;
  e.tick();
  const burst = log.slice(before).filter((x) => x.time < resumeAt + 0.03);
  assert.ok(burst.length <= 1, `burst of ${burst.length}`);
  run(2); e.stop();
  for (const x of log.slice(before)) assert.ok(close(((x.time - t0) / 0.125) % 1, 0, 1e-6) || close(((x.time - t0) / 0.125) % 1, 1, 1e-6), 'off grid');
});

t('count-in: beats only, practice clock starts after it', async () => {
  const { log, run, e, events, t0 } = await rig({ bpm: 120, sig: { num: 4, den: 4 }, accents: [3, 1, 1, 1], countInBars: 1, subdivision: 2, subPattern: [1, 1] });
  run(3.2); e.stop();
  const inCount = log.filter((x) => x.time < t0 + 2 - 1e-6);
  assert.ok(inCount.every((x) => x.role === 'count') && inCount.length === 4);
  const ps = events.find((x) => x.type === 'practice-start');
  assert.ok(close(ps.data.time, t0 + 2));
});

t('practice timer expires on the engine clock and reset clears the run', async () => {
  const { run, e, events } = await rig({ bpm: 60, sig: { num: 1, den: 4 }, accents: [3],
    timer: { enabled: true, minutes: 0, seconds: 2, notify: false } });
  run(2.2);
  assert.equal(e.running, false, 'the engine stops at the countdown expiry');
  assert.equal(events.filter((x) => x.type === 'timer-done').length, 1);
  assert.ok(e.practiceElapsed() >= 2, 'the completed practice time is retained until reset');
  e.reset();
  assert.equal(e.practiceElapsed(), 0, 'reset clears the practice clock');
  await e.start();
  run(1);
  assert.equal(e.running, true, 'play can start a fresh run after reset');
  e.reset();
});

t('tempo trainer: steps at bar lines, stops at target, reports once', async () => {
  const { run, e, store, events } = await rig({ bpm: 60, sig: { num: 1, den: 4 }, accents: [3], trainer: { enabled: true, start: 60, step: 5, every: 2, target: 70 } });
  run(12); e.stop();
  assert.equal(store.get().bpm, 70);
  assert.equal(events.filter((x) => x.type === 'trainer-done').length, 1);
});

t('trainer never drags a hand-set tempo back past the target', async () => {
  const { run, e, store } = await rig({ bpm: 60, sig: { num: 1, den: 4 }, accents: [3], trainer: { enabled: true, start: 60, step: 2, every: 1, target: 100 } });
  run(1); store.set({ bpm: 123 }); e.tempoTouched(); run(5); e.stop();
  assert.equal(store.get().bpm, 123);
});

t('start keeps the tempo you set when no program is on (bug: jumped to 60)', async () => {
  const { e, store } = await rig({ bpm: 123 });
  e.stop(); await e.start(); e.stop();
  assert.equal(store.get().bpm, 123);
});

t('progressive practice: stages switch on time and pause/resume continues', async () => {
  const { run, e, store, events } = await rig({ bpm: 90, sig: { num: 4, den: 4 }, accents: [3, 1, 1, 1],
    progressive: { enabled: true, stages: [{ bpm: 60, seconds: 15 }, { bpm: 80, seconds: 15 }] } });
  assert.equal(store.get().bpm, 60);
  run(10); e.stop();                      // pause after ~10 s
  await e.start(); run(8);                // resume: should be in stage 2 now
  assert.equal(store.get().bpm, 80);
  run(20);
  assert.ok(events.some((x) => x.type === 'progressive-done'));
  assert.equal(e.running, false);
});

t('stop cancels: nothing is scheduled after stop', async () => {
  const { log, run, e } = await rig({ bpm: 200, sig: { num: 4, den: 4 }, accents: [3, 1, 1, 1] });
  run(1); e.stop(); const k = log.length; run(1); assert.equal(log.length, k);
});

t('suspended audio is resumed instead of dying silently', async () => {
  const { run, e, log } = await rig({ bpm: 120, sig: { num: 4, den: 4 }, accents: [3, 1, 1, 1] });
  run(1); e.ctx.state = 'suspended'; e.lastNudge = undefined; e.tick();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(e.ctx.state, 'running');
  const k = log.length; run(1); assert.ok(log.length > k); e.stop();
});

t('a scheduler error never stops the clock', async () => {
  const { run, e, log, store } = await rig({ bpm: 120, sig: { num: 4, den: 4 }, accents: [3, 1, 1, 1] });
  const orig = e.fire.bind(e); let thrown = false;
  e.fire = (...a) => { if (!thrown) { thrown = true; throw new Error('boom'); } return orig(...a); };
  run(2); e.stop();
  assert.ok(thrown && log.length >= 3);
});

t('volume goes up to 200% and the output never clips', async () => {
  const store = new Store();
  const vol = (v) => { store.presets = [{ id: 'v', name: 'v', data: { masterVolume: v } }]; store.loadPreset('v'); return store.get().masterVolume; };
  assert.equal(vol(5), 2); assert.equal(vol(-1), 0); assert.equal(vol(1.6), 1.6);
  assert.equal(Engine.MAX_VOLUME, 2);
  const c = Engine.softClipCurve(), mid = (c.length - 1) / 2;
  assert.ok(Math.abs(c[mid]) < 1e-6, 'silence stays silent');
  assert.ok(Math.abs(c[Math.round(mid + mid * 0.5)] - 0.5) < 1e-3, 'linear below the knee');
  for (let i = 1; i < c.length; i++) assert.ok(c[i] >= c[i - 1], 'monotonic');
  assert.ok(c[c.length - 1] <= 0.995 && c[0] >= -0.995, 'ceiling below full scale');
});

(async () => {
  for (const [name, fn] of tests) { await fn(); n++; console.log('ok —', name); }
  console.log(`\n${n} engine tests passed`);
  process.exit(0);
})().catch((err) => { console.error('FAIL —', err.message); process.exit(1); });
