# How the tuner hears a note

This document explains the algorithm behind the tuner in Tune Up: what it is called, how it turns microphone sound into a note and a number of cents, and how to read what it shows. It is written to be understood without a signal-processing background; the formulas are there for those who want them. The engineering reference, with every constant, measurement and test, is [TUNER.md](TUNER.md).

## In one paragraph

The tuner uses the **McLeod Pitch Method (MPM)**, published by Philip McLeod and Geoff Wyvill in 2005 (“A smarter way to find pitch”). MPM is a *time-domain* method: instead of asking “which frequency is loudest?”, it asks “after how many samples does this waveform repeat itself?”. That repeat time is the **period**, and the pitch is its inverse. Around MPM the app adds three things of its own: it removes the room’s noise before measuring, it checks the harmonics so a low string heard through a phone microphone isn’t read an octave too high, and it smooths and judges the stream of readings over time so the needle is steady but never frozen.

```
microphone ─▶ 8192 samples (~170 ms) ─▶ remove room noise ─▶ MPM: find the period ─▶ harmonic checks
          ─▶ sub-sample precision ─▶ confidence score ─▶ stabiliser (attack, smoothing, decay)
          ─▶ note, target, cents ─▶ needle, status, strings
```

This runs 20 times a second, entirely on your device.

## 1. Why not just look for the loudest frequency?

The obvious approach is a Fourier transform (FFT): split the sound into frequencies and take the strongest one. It fails on real instruments for two reasons.

- **The loudest frequency is often not the note.** A plucked string sounds at its fundamental *f* and at the harmonics 2*f*, 3*f*, 4*f*… On a guitar’s low E (82.4 Hz) the 2nd or 3rd harmonic is usually louder than the fundamental, and a phone microphone cuts low frequencies, so the fundamental can be 20–40 dB down. “Loudest peak” then reads E3 or B3 instead of E2.
- **FFT bins are too coarse.** At 48 000 samples per second and 8192 points, bins are 5.9 Hz apart. Near E1 (41 Hz) that is more than a semitone; a tuner needs to resolve one or two cents (hundredths of a semitone).

Measuring the *period* sidesteps both problems: all the harmonics of a note repeat together every period, whichever of them is loudest, and a period can be measured to a fraction of a sample.

## 2. The core idea: compare the sound with a shifted copy of itself

Take the last 170 ms of sound, *x*₀ … *x*ₙ₋₁. Slide a copy of it along by τ samples (the **lag**) and ask how similar the two are. MPM measures this with the **normalised square difference function (NSDF)**:

```
            2 · Σ xⱼ · xⱼ₊τ
n(τ) = ─────────────────────────
         Σ (xⱼ² + xⱼ₊τ²)
```

(both sums run over the samples where the original and the shifted copy overlap).

How to read it:

| n(τ) | Meaning |
| --- | --- |
| 1 | The copy shifted by τ lines up perfectly with the original: τ is a period. |
| 0 | No relationship. |
| −1 | The copy is the original upside down (half a period, for a pure tone). |

Because it is divided by the energy of the overlap, *n* does not depend on how loud you play, and it stays between −1 and 1.

For a note with period *T*, *n*(τ) climbs to a peak near τ = *T*, and again near 2*T*, 3*T*… (a waveform that repeats every *T* also repeats every 2*T*). Between the peaks it dips below zero. The plot is a row of hills, and the job is to pick the right hill.

**Speed.** Computed directly, the NSDF costs N² multiplications. The numerator is an autocorrelation, and by the **Wiener–Khinchin theorem** an autocorrelation is the inverse Fourier transform of the power spectrum, so the app computes it with two FFTs (the buffer is zero-padded to 2N so the copy doesn’t wrap around). That is about 1.7 ms per frame on a laptop.

## 3. Picking the right peak: the MPM rule

1. Find the **key maxima**: the highest point of each hill where *n* > 0.
2. Find the highest of them, *n*ₘₐₓ.
3. The period is the **first** key maximum that reaches at least *k* · *n*ₘₐₓ, with *k* = 0.9.

Both halves of the rule matter:

- **“First”** prevents octave-down errors. The peaks at 2*T* and 3*T* are as high as the one at *T*; taking the earliest one that is good enough lands on *T*.
- **“Within 90 % of the best”** prevents octave-up errors. A note with period *T* can make a small bump at *T*/2, but that bump only scores close to the true peak when the odd harmonics are almost silent, that is, when the note really is an octave higher.

## 4. What the app adds to MPM

### 4.1 Removing the room before measuring

Fans, traffic, breath and the microphone’s own hiss spread their energy evenly across the spectrum; a note concentrates its energy on a few harmonics. Before the NSDF is computed, the power spectrum is split into bands of 180 Hz, the noise floor of each band is estimated (the median power divided by ln 2, which is the mean of pure noise in one FFT bin), and 2.5 × that floor is subtracted from every bin. Without this step, noise lowers every NSDF peak in proportion to the signal-to-noise ratio, and a neighbouring octave can win.

### 4.2 Checking the harmonics

The chosen period is then cross-examined against the cleaned spectrum:

- **Is the note an octave lower?** This is the phone-microphone case. With the fundamental cut away, the strongest pattern repeats at *T*/2 and plain MPM reads an octave up. The app looks at the candidate at twice the period: if it is nearly as periodic and *its own* partials (the odd multiples that only the lower note would produce) carry at least 2 % of the energy of the shared ones, the lower note is the answer. A real low string keeps that ratio above about 3.5 %; a real higher note stays below 0.3 %.
- **Is the note shorter-period, with a stray low sound on top?** A guitar body’s air resonance (around 100 Hz) or a sympathetic string can make a multiple of the period look best. If a candidate at 1/m of the period (m = 2…6) is strong and the partials only the longer period would explain carry under 6 % of the energy, the shorter period wins.

### 4.3 Precision finer than one sample

At 48 kHz, one sample of period is about 4 cents at A2 and 30 cents at A5, far too coarse. Two refinements fix that:

- **Parabolic interpolation.** A parabola is fitted through the peak and its two neighbours, *y*₋₁, *y*₀, *y*₊₁, and its top is taken as the true peak: τ = τ₀ + (*y*₋₁ − *y*₊₁) / (2 (*y*₋₁ − 2*y*₀ + *y*₊₁)).
- **Using the later peaks.** For high notes, the peaks at 2*T* … 8*T* are measured too and divided back, which spreads the rounding error over many periods.

### 4.4 How much to trust one reading

Each estimate gets a **confidence** score built from three independent pieces of evidence:

| Evidence | What it says |
| --- | --- |
| **Clarity**: the NSDF height at the chosen period, on the *original* (uncleaned) sound | How cleanly the waveform repeats |
| **Level above the room** | Whether there is a note at all, or just the room |
| **Harmonicity**: share of the energy that sits on the harmonics of the result | Whether this is one pitched note, not several or none |

If the previous frame found the same pitch, the score is raised: noise rarely repeats its mistakes, but a string repeats its pitch. This is what lets a low E in a noisy room be read (each frame only moderately clear, but every frame agreeing) while one clean-looking burst of noise is ignored.

### 4.5 From a stream of readings to a steady needle

The **stabiliser** turns 20 readings a second into what you see:

- **Attack.** A sudden rise in level is a new pluck. For about 160 ms only very clear frames can start a note, so the thump of the pick isn’t shown as a note, and “In tune” waits until the pitch has settled (a plucked string starts slightly sharp).
- **Smoothing.** The median of the last five readings, then a filter that follows quickly when the change is larger than the readings’ own scatter (you are turning the peg) and slowly when it is within it (jitter). A steady glide is followed along its own line, so the needle doesn’t lag behind your hand.
- **Octave continuity.** Once a note is established, a frame an octave away is read at the note’s own period: late in its decay, a low string is mostly 2nd harmonic.
- **Decay.** When the note has faded into the room, the last good reading stays on screen, dimmed, with “Pluck again”, instead of a value that wanders as noise takes over.

## 5. From a frequency to “tune up 12 cents”

With the frequency *f* known, the rest is arithmetic in **equal temperament**, relative to the reference pitch A4 (440 Hz unless you change it):

```
semitones from A4:  s = 12 · log₂(f / A4)
nearest note:       round(s), named on the 12-note scale; middle C is C4
target frequency:   f_t = A4 · 2^(s_t / 12)   (the string you tune, or the nearest note, or a typed frequency)
cents:              c = 1200 · log₂(f / f_t)
```

100 cents make a semitone. “In tune” means |c| is within the tolerance you set (±3 cents by default) and the note has settled.

**A worked example.** Your A string plays at 109.24 Hz.
At 48 kHz its period is 48 000 / 109.24 = 439.4 samples.
The target is A2 = 440 · 2^(−24/12) = 110.00 Hz, so c = 1200 · log₂(109.24 / 110.00) = −12 cents.
The status reads “Tune up”, the needle sits 12 cents left of centre, and the measurements show 109.24 Hz, target 110.00 Hz, difference −0.76 Hz, −12 ¢.

## 6. How to read what the tuner shows

| On screen | Comes from | How to use it |
| --- | --- | --- |
| **Note and octave** (big letters) | The nearest note to *f* | It changes only once the pitch is 58 cents away from the note shown (50 is the midpoint), so it doesn’t flicker between two notes. |
| **Needle** | Cents from the target, −50 to +50 | Left is flat, right is sharp. The shaded band is your tolerance. |
| **Hz and ¢** | *f* and *c* | The exact values behind the needle. |
| **Status line** | Cents and the stabiliser’s state | “Tune up” / “Tune down”, “In tune”, “Settling…” (in tolerance, still on the attack), “Pluck again” (the note has faded). |
| **Signal quality** (three bars) | The confidence score of § 4.4 | One bar: weak; three: clear. Fewer bars: play closer to the microphone, or pluck again. |
| **Signal** card (Advanced) | The waveform, aligned on each period | A clean repeating shape means a clear reading; a ragged one means noise or several notes. Its numbers: level, clarity, confidence and window length. |
| **Measurements** (Advanced) | All of the above in a table | Measured and target frequency, difference in Hz and cents, nearest note, reference pitch, confidence, level. |

## 7. Why MPM and not YIN

YIN (de Cheveigné and Kawahara, 2002) is the other well-known time-domain detector. It uses a closely related difference function but decides between a period and its multiples with a fixed threshold, without looking at the harmonics. Both were run on the same 165 recordings of real instruments, frame by frame, through simulated microphones:

| Microphone | MPM with the checks above | YIN (threshold 0.15) |
| --- | --- | --- |
| Studio | 97.7 % | 94.2 % |
| Phone | 96.2 % | 88.3 % |
| Noisy room | 68.3 % | 46.7 % |

(Single frames include the weak tail of each note; with the stabiliser the app reads the right note in 99.5 % or more of the frames, 95 % in a noisy room.) Most of YIN’s misses were octave or twelfth errors, exactly what the MPM rule and the harmonic checks are designed to avoid. YIN is kept in the code (`method: 'yin'` in `js/tuner/pitch.js`) for comparison only.

## 8. Where it lives in the code

| File | Section of this document |
| --- | --- |
| `js/tuner/audio.js` | The microphone, with the browser’s voice processing switched off |
| `js/tuner/engine.js` | 20 analyses a second, the window length |
| `js/tuner/pitch.js` | §§ 2–4.3: noise removal, NSDF, the MPM rule, harmonic checks, precision |
| `js/tuner/confidence.js` | § 4.4 |
| `js/tuner/stabilizer.js` | § 4.5 |
| `js/tuner/notes.js`, `js/tuner/model.js` | § 5: notes, targets, cents, “in tune” |
| `tests/pitch.test.js`, `tests/recordings.test.js` | The measurements quoted here |

## References

- P. McLeod and G. Wyvill, “A smarter way to find pitch”, *Proceedings of the International Computer Music Conference*, 2005.
- A. de Cheveigné and H. Kawahara, “YIN, a fundamental frequency estimator for speech and music”, *Journal of the Acoustical Society of America* 111 (4), 2002.
