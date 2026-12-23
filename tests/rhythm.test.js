/* Run: node tests/rhythm.test.js */
require('../js/metronome/rhythm.js');
const R = globalThis.MN.rhythm;
const assert = require('assert');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok —', name); };

t('tempo markings', () => {
  assert.equal(R.marking(60), 'Adagio');
  assert.equal(R.marking(120), 'Allegro');
  assert.equal(R.marking(20), 'Grave');
  assert.equal(R.marking(300), 'Prestissimo');
});
t('tap tempo', () => {
  const tt = new R.TapTempo();
  let now = 0; let bpm = null;
  for (let i = 0; i < 5; i++) { bpm = tt.tap(now); now += 0.5; }
  assert.equal(bpm, 120);
  tt.tap(now + 5); // long gap resets
  assert.equal(tt.count(), 1);
  const tt2 = new R.TapTempo(); tt2.tap(0); tt2.tap(0.05); // too fast ignored
  assert.equal(tt2.count(), 1);
});
t('trainer never overshoots', () => {
  const cfg = { start: 60, step: 7, target: 100 };
  let b = 60; for (let i = 0; i < 20; i++) b = R.trainerStep(b, cfg);
  assert.equal(b, 100);
  const down = { start: 120, step: 10, target: 85 };
  b = 120; for (let i = 0; i < 20; i++) b = R.trainerStep(b, down);
  assert.equal(b, 85);
});
t('progressive stages', () => {
  const s = [{ bpm: 60, seconds: 120 }, { bpm: 65, seconds: 120 }];
  assert.equal(R.progressiveStage(s, 10).bpm, 60);
  assert.equal(R.progressiveStage(s, 130).bpm, 65);
  assert.equal(R.progressiveStage(s, 240), null);
});
console.log(`\n${n} test groups passed`);
