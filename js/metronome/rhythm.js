/* metronome/rhythm.js — tempo markings, tap tempo and the tempo programs. No DOM, no audio.
   The meter, note values and durations are in metronome/timing.js. */
(function (root) {
  const MN = (root.MN = root.MN || {});

  const MARKINGS = [
    { name: 'Grave', min: 20, max: 39 },
    { name: 'Largo', min: 40, max: 44 },
    { name: 'Lento', min: 45, max: 49 },
    { name: 'Larghetto', min: 50, max: 54 },
    { name: 'Adagio', min: 55, max: 65 },
    { name: 'Andante', min: 66, max: 75 },
    { name: 'Moderato', min: 76, max: 97 },
    { name: 'Allegretto', min: 98, max: 109 },
    { name: 'Allegro', min: 110, max: 139 },
    { name: 'Vivace', min: 140, max: 167 },
    { name: 'Presto', min: 168, max: 199 },
    { name: 'Prestissimo', min: 200, max: 300 },
  ];

  function marking(bpm) {
    let m = MARKINGS[0];
    for (const x of MARKINGS) if (bpm >= x.min) m = x;
    return m.name;
  }

  /* Tap tempo with rolling average and sanity filtering. */
  class TapTempo {
    constructor({ resetAfter = 2.0, minInterval = 0.18, maxInterval = 3.0, window = 6 } = {}) {
      this.taps = [];
      this.resetAfter = resetAfter;
      this.minInterval = minInterval;
      this.maxInterval = maxInterval;
      this.window = window;
    }
    tap(now) {
      const last = this.taps[this.taps.length - 1];
      if (last !== undefined) {
        const gap = now - last;
        if (gap > this.resetAfter || gap > this.maxInterval) this.taps = [];
        else if (gap < this.minInterval) return this.bpm();
      }
      this.taps.push(now);
      if (this.taps.length > this.window + 1) this.taps.shift();
      return this.bpm();
    }
    bpm() {
      if (this.taps.length < 2) return null;
      const intervals = [];
      for (let i = 1; i < this.taps.length; i++) intervals.push(this.taps[i] - this.taps[i - 1]);
      const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      return Math.round(60 / avg);
    }
    count() { return this.taps.length; }
    reset() { this.taps = []; }
  }

  /* Tempo trainer: next tempo after an interval has elapsed. */
  function trainerStep(current, cfg) {
    const dir = cfg.target >= cfg.start ? 1 : -1;
    // Already at or past the target (e.g. the player moved the tempo by hand): hold, never jump back.
    if (dir > 0 ? current >= cfg.target : current <= cfg.target) return current;
    const next = current + dir * Math.abs(cfg.step);
    if (dir > 0) return Math.min(next, cfg.target);
    return Math.max(next, cfg.target);
  }

  /* Progressive practice: which stage is active at elapsed seconds. */
  function progressiveStage(stages, elapsed) {
    let acc = 0;
    for (let i = 0; i < stages.length; i++) {
      acc += stages[i].seconds;
      if (elapsed < acc) return { index: i, bpm: stages[i].bpm, remaining: acc - elapsed };
    }
    return null;
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  MN.rhythm = {
    MARKINGS, marking, TapTempo, trainerStep, progressiveStage, clamp,
  };
})(typeof window !== 'undefined' ? window : globalThis);
