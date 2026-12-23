# Metronome timing

How the metronome turns a time signature and a tempo into clicks. The model is in
`js/metronome/timing.js` (pure functions, no DOM, no audio), the scheduler in
`js/metronome/engine.js`, and the rules for changing the meter in `js/metronome/store.js`.

## Four ideas, kept apart

| Idea | Setting | Example | What it decides |
|---|---|---|---|
| Time signature | `sig: { num, den }` | 6/8 | How long a bar is: `num` notes of value `den` |
| Beats (grouping) | `grouping: [3, 3]` | 6/8 as 3+3 | How the bar is felt. Each number is one beat, counted in `den` notes; every beat is one click |
| Tempo note | `tempoNote: 'dq'` | ♩. = 60 | Which note value the BPM number counts |
| Subdivision | `subdivision: 0 … 8` | 3 | How many equal pulses each beat is split into. 1 = none, 0 = the meter's own pulses (3 eighths in a ♩. beat, 2 or 3 in 7/8 as 2+2+3) |

None of them is changed to follow another. Changing the time signature brings its usual
grouping and accents, keeps BPM and tempo note exactly as they were, and offers (never
applies) the tempo note the meter is usually counted in: 6/8 offers the dotted quarter, 2/2 the half note.

Settings saved before 3.2 had no tempo note: BPM counted the denominator note, or the dotted
beat of a compound meter set to *Dotted beats*. They are read that way (`timing.migrate`),
so an old setup sounds exactly as it did.

## The maths

Every duration is measured in quarter notes. All the note values are binary fractions, so
bar and beat positions are exact in floating point:

| Note | whole | dotted half | half | dotted quarter | quarter | dotted eighth | eighth | dotted 16th | 16th | 32nd |
|---|---|---|---|---|---|---|---|---|---|---|
| Quarters | 4 | 3 | 2 | 1.5 | 1 | 0.75 | 0.5 | 0.375 | 0.25 | 0.125 |

The app draws these notes itself (`timing.notePath`, SVG paths, also used on the floating
metronome's canvas). It never relies on music-font characters, which many computers lack and
show as boxes.

One tempo note lasts 60 / BPM seconds, and everything else is proportional:

    duration(x) = (60 / BPM) × q(x) / q(tempo note)
    seconds per quarter = 60 / (BPM × q(tempo note))
    bar = num × 4 / den quarters        beat k = grouping[k] × 4 / den quarters

| Case | Bar | Tempo | Beat | Bar length |
|---|---|---|---|---|
| A | 4/4, 1+1+1+1 | ♩ = 60 | 1 s | 4 s |
| B | 6/8, 3+3 | ♩. = 60 | 1 s (eighths 1/3 s) | 2 s |
| C | 6/8, six | ♪ = 60 | 1 s | 6 s |
| D | 12/8, 3+3+3+3 | ♩. = 60 | 1 s (12 eighths) | 4 s |
| E | 12/8, 3+3+3+3 | ♩ = 60 | 1.5 s | 6 s |
| F | 4/4 → 6/8 | ♩ = 60 kept | 1.5 s | 3 s (three quarter notes) |
| G | 4/4, tempo note → ♩. | ♩. = 60 | ♩ = 2/3 s | 8/3 ≈ 2.667 s |

The tempo marking (Largo, Allegro…) describes the beat you feel: it is taken from how many
first beats of the bar pass in a minute, not from the BPM number. Tap tempo works the same
way round: you tap beats, and the BPM is worked out for the tempo note.

## Scheduling

The scheduler runs a short look-ahead (0.12 s while the page is visible) driven by a Web
Worker clock. All sound is scheduled on the `AudioContext` clock, never by timers.

A pulse's time is never built by adding up intervals. It is

    anchor.time + (position − anchor.position) × seconds per quarter

where the position is in quarter notes since the start. That is one multiplication from an
anchor, so nothing accumulates: after an hour of 7/8 at ♪ = 137 with quintuplets, every
downbeat is within 10⁻⁹ s of `bar × n`. The anchor moves only when the tempo changes, BPM or
tempo note, and then to the musical position reached at that moment (or at the last
scheduled pulse, if that is later). So the rest of the beat follows the new tempo, and no
pulse can fall in the past and be lost. A change of meter or grouping lets the beat in
progress finish, and the bar continues with the new beats.

The visual layer gets the same events with the same audio-clock times, so the ring and the
sound stay together. Beats are drawn where they fall in time: the long third beat of 7/8 as
2+2+3 takes 3/7 of the circle.

## Accents

Strong, medium and weak beats differ in pitch as well as level, always in that order. The
weak beat plays the beat voice at its own pitch, the medium beat a whole tone higher (×1.12),
and the strong beat a fifth above the weak beat (×1.5). When the accent voice differs from the
beat voice, it is tuned against the beat voice's nominal pitch (each voice declares one in
`sounds.js`). Each step is also louder: weak 0.72, medium 0.85 × and strong 1.3 × the accent
level.

## Tests

- `tests/timing.test.js`: the model; cases A–G as numbers; groupings, suggestions, accents and
  the migration of old settings.
- `tests/engine.test.js`: the real scheduler against a simulated audio clock. Cases A–G as
  scheduled clicks (intervals, beats per bar, pulses per bar), F and G changed while
  playing, an hour without drift, a faster tempo late in a slow beat losing no click, and a
  grouping change mid-beat.
- `tests/browser.test.js`, the audio itself:
  - **Rendered:** the real engine, voices, limiter and clipper are rendered into an
    `OfflineAudioContext`. Every click is found in the waveform, and intervals, bar lengths,
    beats per bar and accent levels are measured for A–G, including changes made while it
    plays.
  - **Live:** the meter and tempo note are set up with the buttons, then the metronome plays
    in real time. An `AudioWorklet` captures the output with exact sample frames, and the
    onsets fall on the grid within 1 ms.

The output reaches the speakers about 10 ms after the scheduled time, the same for every
click: that is the look-ahead of the output limiter. It does not change any interval.

## Limits

- A beat is a whole number of denominator notes. Eighth-note beats in a 4/4 bar need 8/8 (or
  4/4 with duplets and accents).
- Tuplets divide a beat into equal parts. Nested tuplets and cross-beat tuplets are not
  modelled (polyrhythm covers evenly spaced pulses across the whole bar).
- BPM stays within 20–300 of whatever note it counts. With a long tempo note and a fast BPM
  (whole note = 300), the clicks can come faster than is musically useful.
