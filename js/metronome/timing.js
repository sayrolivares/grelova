/* metronome/timing.js — the musical model of the metronome. Pure: no DOM, no audio.

   Four independent ideas (see docs/METRONOME-TIMING.md):
     • the time signature   {num, den}: how long a bar is, in denominator notes;
     • the grouping         [3, 3]: how the bar is felt, as beats of so many denominator
                            notes (6/8 as 3+3 = two beats, 7/8 as 2+2+3 = three beats);
                            each beat is one click;
     • the tempo note       'dq': the note value the BPM number counts (♩. = 60);
     • the subdivision      how many equal pulses each beat is split into, or 'pulses'
                            (0): split every beat into its denominator notes.
   None of them is ever changed to follow another: a new meter suggests a tempo note, it
   never applies one.

   Durations are measured in quarter notes. Every note value here is a binary fraction
   (1.5, 0.75, 0.375…), so bar and beat positions are exact in floating point; seconds
   come from one multiplication by the seconds per quarter note. */
(function (root) {
  const MN = (root.MN = root.MN || {});

  /* id → length in quarter notes; den/dotted name it in words (core/notation.js). Notes are
     drawn with notePath(), never with music-font characters, which many computers lack. */
  const NOTES = [
    { id: 'w', q: 4, den: 1 },
    { id: 'dh', q: 3, den: 2, dotted: true },
    { id: 'h', q: 2, den: 2 },
    { id: 'dq', q: 1.5, den: 4, dotted: true },
    { id: 'q', q: 1, den: 4 },
    { id: 'de', q: 0.75, den: 8, dotted: true },
    { id: 'e', q: 0.5, den: 8 },
    { id: 'ds', q: 0.375, den: 16, dotted: true },
    { id: 's', q: 0.25, den: 16 },
    { id: 't', q: 0.125, den: 32 },
  ];
  const NOTE = Object.fromEntries(NOTES.map((n) => [n.id, n]));
  const byQ = (q) => NOTES.find((n) => n.q === q) || null;
  const note = (id) => NOTE[id] || NOTE.q;

  /* The shape of a note value as SVG path data in a 24 × 32 box (nonzero fill), so notes are
     drawn the same everywhere instead of depending on a music font: in the page as <path d>,
     on a canvas as new Path2D(d). */
  function notePath(id) {
    const n = note(id), f = (x) => +x.toFixed(2);
    /* an ellipse; `hole` winds it the other way, so under the nonzero rule it cuts a hole
       (and the stem can overlap the head without leaving a gap) */
    const oval = (cx, cy, rx, ry, deg, hole) => {
      const c = Math.cos((deg * Math.PI) / 180) * rx, s = Math.sin((deg * Math.PI) / 180) * rx, w = hole ? 1 : 0;
      return `M${f(cx + c)} ${f(cy + s)}A${rx} ${ry} ${deg} 1 ${w} ${f(cx - c)} ${f(cy - s)}A${rx} ${ry} ${deg} 1 ${w} ${f(cx + c)} ${f(cy + s)}Z`;
    };
    if (n.den === 1) return oval(10, 24, 6.4, 4.3, -10) + oval(10, 24, 3.4, 2.3, 50, true);      // whole note: open, no stem
    let d = oval(7.4, 26, 5, 3.6, -22);                                                            // head
    if (n.den === 2) d += oval(7.4, 26, 3.4, 1.6, -35, true);                                      // open head of a half note
    d += 'M11.1 25.2H12.5V3H11.1Z';                                                          // stem
    for (let i = 0, flags = Math.log2(n.den) - 2; i < flags; i++) {                           // flags: 1 eighth, 2 sixteenth, 3 thirty-second
      const y = 3 + i * 5;
      d += `M12.5 ${y}C12.8 ${y + 4} 19.5 ${y + 6} 17.6 ${y + 12.5}C17.5 ${y + 8.5} 14.6 ${y + 6.5} 12.5 ${y + 6}Z`;
    }
    if (n.dotted) d += oval(18.6, 26.5, 1.7, 1.7, 0);
    return d;
  }

  /* The same as inline SVG markup, sized like a letter by the .nv-ico rule in the CSS. */
  const noteSvg = (id) => `<svg class="nv-ico" viewBox="0 0 24 32" aria-hidden="true"><path d="${notePath(id)}"/></svg>`;

  /* ---------------- meter ---------------- */
  const SIGNATURES = [[2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [2, 2], [3, 8], [6, 8], [7, 8], [9, 8], [12, 8]];
  const barQuarters = (sig) => (sig.num * 4) / sig.den;
  const isCompound = (sig) => sig.den >= 8 && sig.num % 3 === 0 && sig.num >= 6;
  /* The note value of a beat of k denominator notes, or null (5 eighths has no single note). */
  const groupNote = (k, den) => byQ((k * 4) / den);

  const fill = (n, k) => new Array(n / k).fill(k);
  /* The conventional reading: compound meters in dotted beats, 5/8 as 3+2, 7/8 as 2+2+3,
     other odd eighths in threes ending in twos; anything over 4 (and short eighth bars)
     one beat per denominator note. */
  function defaultGrouping(sig) {
    const n = sig.num;
    if (isCompound(sig)) return fill(n, 3);
    if (sig.den < 8 || n <= 4) return fill(n, 1);
    if (n === 7) return [2, 2, 3];
    const twos = n % 3 === 1 ? 4 : 2;            // 8 = 3+3+2, 10 = 3+3+2+2, 11 = 3+3+3+2
    return fill(n - twos, 3).concat(fill(twos, 2));
  }

  const sum = (g) => g.reduce((a, b) => a + b, 0);
  const validGrouping = (g, num) => Array.isArray(g) && g.length >= 1 && g.length <= 32 && g.every((k) => Number.isInteger(k) && k >= 1) && sum(g) === num;
  /* "2+2+3", "3 3 2" or "2,3" → [2, 2, 3]; anything else → null */
  function parseGrouping(text, num) {
    const g = String(text).trim().split(/[\s+,]+/).map(Number);
    return validGrouping(g, num) ? g : null;
  }

  /* Ways to feel the meter, the conventional one first: the rotations of an uneven grouping
     (2+2+3, 2+3+2, 3+2+2), equal beats of every size that fits, and the bar in one. */
  function groupingOptions(sig) {
    const n = sig.num, out = [], seen = new Set();
    const add = (g) => { const k = g.join('+'); if (!seen.has(k) && validGrouping(g, n)) { seen.add(k); out.push(g); } };
    const def = defaultGrouping(sig);
    add(def);
    for (let i = 1; i < def.length; i++) add(def.slice(i).concat(def.slice(0, i)));
    for (const k of [1, 2, 3, 4]) if (n % k === 0 && n / k >= 2) add(fill(n, k));
    if (n > 1 && groupNote(n, sig.den)) add([n]);              // the bar in one, when one note lasts a bar
    return out;
  }

  /* The note value one BPM count conventionally refers to: the beat of the default grouping
     when its beats are equal and nameable, otherwise the denominator note. */
  function suggestedTempoNote(sig) {
    const g = defaultGrouping(sig);
    const n = g.every((k) => k === g[0]) && groupNote(g[0], sig.den);
    return (n || groupNote(1, sig.den) || NOTE.q).id;
  }

  /* Beats of the bar: [{ start, len }] in quarter notes, plus the grouping they came from. */
  function layout(sig, grouping) {
    const unit = 4 / sig.den;
    let at = 0;
    return grouping.map((k) => { const b = { start: at, len: k * unit, size: k }; at += b.len; return b; });
  }

  /* ---------------- durations ---------------- */
  /* One tempo note lasts 60 / BPM seconds; every other duration is proportional:
       duration(x) = (60 / BPM) × q(x) / q(tempo note). */
  const secondsPerQuarter = (bpm, tempoNote) => 60 / (bpm * note(tempoNote).q);
  const noteSeconds = (id, bpm, tempoNote) => (60 / bpm) * (note(id).q / note(tempoNote).q);
  const barSeconds = (sig, bpm, tempoNote) => barQuarters(sig) * secondsPerQuarter(bpm, tempoNote);
  /* How many of the main beat (the first beat of the bar) pass in a minute. */
  const beatRate = (s) => (s.bpm * note(s.tempoNote).q) / ((s.grouping[0] * 4) / s.sig.den);

  /* ---------------- accents & subdivisions ---------------- */
  /* 3 strong, 2 medium, 1 weak, 0 silent. The bar's first beat is strong. A bar counted in
     single denominator notes (6/8 as six) puts a medium accent where the conventional
     grouping starts a beat; otherwise four beats accent the third and 5–7 beats the fourth. */
  function defaultAccents(sig, grouping) {
    const n = grouping.length, a = new Array(n).fill(1);
    a[0] = 3;
    const conv = defaultGrouping(sig);
    if (grouping.every((k) => k === 1) && conv.length < n) { let at = 0; for (const k of conv.slice(0, -1)) a[(at += k)] = 2; }
    else if (n === 4) a[2] = 2;
    else if (n >= 5 && n <= 7) a[3] = 2;
    return a;
  }

  const SUBDIVISIONS = [1, 0, 2, 3, 4, 5, 6, 7, 8];   // 1 = off, 0 = the meter's own pulses
  /* Pulses in a beat of `size` denominator notes. */
  const pulsesIn = (size, subdivision) => (subdivision === 0 ? size : subdivision);

  /* Fractional positions of each pulse within one beat; swing-type feels shape even pairs. */
  const FEEL_RATIO = { straight: 0.5, swing: 2 / 3, shuffle: 0.7, dotted: 0.75 };
  function subOffsets(n, feel) {
    const r = FEEL_RATIO[feel] || 0.5, out = [];
    for (let i = 0; i < n; i++) out.push(n % 2 === 0 && r !== 0.5 ? (Math.floor(i / 2) + (i % 2 ? r : 0)) * (2 / n) : i / n);
    return out;
  }

  /* ---------------- settings from before 3.2 ----------------
     The old model had no tempo note: BPM counted the denominator note, or the dotted
     beat of a compound meter set to "Dotted beats". Read that way, a saved setup sounds
     exactly as it did. */
  function migrate(saved) {
    if (!saved || !saved.sig || saved.tempoNote !== undefined) return saved;
    const sig = { num: saved.sig.num, den: saved.sig.den };
    const dotted = isCompound(sig) && saved.sig.compound !== false;
    const out = Object.assign({}, saved, { sig, grouping: dotted ? fill(sig.num, 3) : fill(sig.num, 1) });
    out.tempoNote = ((dotted ? groupNote(3, sig.den) : groupNote(1, sig.den)) || NOTE.q).id;
    return out;
  }

  MN.timing = {
    NOTES, NOTE, note, notePath, noteSvg, byQ, SIGNATURES, barQuarters, isCompound, groupNote, defaultGrouping, validGrouping, parseGrouping,
    groupingOptions, suggestedTempoNote, layout, secondsPerQuarter, noteSeconds, barSeconds, beatRate, defaultAccents,
    SUBDIVISIONS, pulsesIn, subOffsets, migrate,
  };
})(typeof window !== 'undefined' ? window : globalThis);
