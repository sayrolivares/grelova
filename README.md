<p align="center">
  <img src="icons/logo.svg" width="96" alt="Grelova logo">
</p>

<h1 align="center">Grelova</h1>

<p align="center">
  <em>Made for musicians, by a musician.</em><br>
  A pleasant-sounding practice metronome and a precise chromatic tuner that run in your browser.
</p>


---

The app opens directly on the metronome; there is no tool-picker step. The header switches between the metronome and tuner, the logo returns to the metronome, and `#tuner` and `#metronome` deep links still work. On the tuner, press start, allow the microphone, play a string. The needle, the note and a plain "tune up / tune down / in tune" tell you what to do, and the frequency is always on screen. The other tool is one tap away, and switching between them stops the one you leave. On a computer the app fills the window: the tool sits in the middle, its tools on the left and its settings on the right, each side scrolling on its own. Both work on phones, tablets and computers, with nothing to install or sign up for.

## Tuner

### Tuning
- Chromatic: detects all twelve notes from B0 (31 Hz, a 5-string bass) up to C8, not just guitar strings
- Shows the note and octave, the measured frequency in Hz, the target frequency, the difference in Hz and in cents
- A steady needle with a tolerance zone, and words and arrows as well as colour, so the state is clear at a glance
- "In tune" holds steadily while you stay within the tolerance, and waits until the pluck has settled
- "Pluck again" when a note has died away, instead of a reading that wanders
- Three small bars show how sure the tuner is of what it hears
- Built for phone microphones: reads a low E even when the microphone has cut its fundamental, and in a noisy room
- Auto mode follows the string you play (and shows plain note names rather than guess); Manual mode tunes the string you pick
- Strings you've brought in tune get a mark, so you can work through the instrument one string at a time

### Instruments
- Guitar: standard, Drop D, half step down, D standard (whole step down), Drop C, Open D, Open G, Open E, Open C, DADGAD, 7-string
- Bass: 4, 5 and 6-string standard, Drop D, half step down, 5-string Drop A
- Violin, viola, cello, double bass (orchestral, solo, 5-string), ukulele (high G, low G, D tuning, baritone), mandolin and 5-string banjo
- Your own tunings for any instrument with up to 12 strings, saved in your browser: **Create a custom tuning** at the top of each instrument starts from its tuning, and − and + move each string a semitone
- A left-handed layout: strings from high to low and the settings on the left

### Advanced mode
- Reference pitch: A4 from 400 to 480 Hz in 0.1 Hz steps, with 415, 432, 440, 442 and 443 one tap away
- Tune to any frequency you type, measured in cents
- Tolerance of ±1, 2, 3, 5 or 10 cents
- A full measurement table: measured and target frequency, difference, cents, nearest note, reference, confidence and level
- A reference tone (any note or frequency, sine or triangle, adjustable volume)
- A live view of the signal, a sensitivity setting for quiet instruments or loud rooms, sharp or flat note names, a microphone picker, and a list of the notes you've tuned this session

## Metronome

### Timing and rhythm
- Tempo from 20 to 300 BPM: slider, ±1/5/10 buttons, typed value, arrow keys or tap tempo
- A **tempo note** you choose: BPM can count whole, dotted half, half, dotted quarter, quarter, dotted eighth, eighth, dotted sixteenth, sixteenth or thirty-second notes, shown as "♩. = 60"; the beat and bar length are shown in seconds
- Traditional Italian tempo markings (Largo, Andante, Allegro…) that update as you go
- Any time signature, from 2/4 to 12/8 or a custom one. Changing it never changes the tempo; the tempo note a meter is usually counted in is offered, not applied
- **Beats:** how the bar is felt, one click each — 6/8 as two dotted beats, six eighths or three quarters, 7/8 as 2+2+3, 3+2+2 or 2+3+2, or your own grouping
- Accent pattern with four levels per beat (strong, medium, weak, silent), and patterns you can save
- Subdivisions of each beat, whatever note it is: the meter's own pulses, or 2 to 8 equal pulses (duplets to octuplets), with each pulse accented or muted individually
- Straight, swing, shuffle and dotted feel
- Two beat views: a **circle** with the beats round a ring, or a **row** of balls read left to right, where each ball grows as it sounds

### Sound
- Ten sounds synthesized in the browser: soft and warm woodblock, muted and felt piano, soft click, rim click, marimba, bell, analog pulse and traditional tick
- A separate sound for beats, accents, subdivisions and polyrhythm
- Individual volume levels, stereo position and optional room ambience

### Practice tools
- **Count-in** of 1, 2, 4 or 8 bars
- **Silent bars:** the click drops out for a few bars so you can check your inner pulse
- **Tempo trainer:** speeds up (or slows down) by a step every few bars until it reaches a target
- **Progressive practice:** a list of tempos, each held for a set time, with automatic changes between them
- **Polyrhythms:** fully custom pulses per bar (2–30), following the selected meter and tempo
- **Practice timer** with play/pause, a remaining-time counter, reset and a gentle chime when time is up. Reset or switching the timer off stops the metronome and restores the configured duration
- **Floating metronome:** a small widget with the beats, time signature, tempo ± and play/stop. It pops out over your other tabs and apps (picture-in-picture) and docks in a corner of the page when you scroll away

### Sessions
- Save complete setups as presets, then load, copy, rename or update them
- A practice log with duration, start and end tempo, meter and settings for every session
- Simple statistics: total time, days practiced this week, streak, average session

## Everywhere
- Four themes from one twelve-color palette: Luthier (walnut, brass and ice blue) and Nocturne (indigo and moonlight), each in light and dark, each a neutral grey page with three flat colors: an accent for the main actions, a second for what is selected and a third for rhythmic detail, plus an automatic mode that follows your device; High contrast is black and white with bold borders.
- Accessibility: text size from 80 % to 160 %, a Stand mode with big readouts you can see from a music stand, and colorblind-safe tuner colors (blue for in tune, orange for out of tune)
- Simple and Advanced modes, help hints on every control, and full keyboard shortcuts
- In English, Spanish, German, Italian, French and Dutch, chosen from your browser on first visit and changeable in Settings
- Music notation follows the language (C D E… in English, Do Re Mi… in Spanish, Italian and French, H and B♭ = B in German, Bes in Dutch; quarter note, crotchet, negra, Viertelnote…), or pick another notation without changing the language. When they differ, the language's name appears in parentheses: Spanish with German notation shows "H (Si)" and "negra (Viertelnote)"
- Installable to your phone or tablet home screen

## Keyboard shortcuts

| Key | Tuner | Metronome |
| --- | --- | --- |
| Space | Start / stop listening | Play / pause |
| ← / → | Previous / next string | |
| ↑ / ↓ | | Tempo ±1 (Shift ±5, Alt ±10) |
| T | | Tap tempo |
| R | | Stop and reset |
| M | | Mute / unmute |
| H | Help hints on / off | Help hints on / off |

## Privacy

The app collects nothing. The tuner listens only while you have pressed start; your instrument's sound is analysed on your device as it arrives and is never recorded, stored or sent anywhere. The microphone is released when you stop, switch to the metronome, hide the page, or after five minutes without a note. There are no accounts, analytics, trackers, cookies or ads, and the app makes no requests to third parties: the text uses your device’s own typeface, every sound is generated on your device, and the page tells your browser to refuse connections to other sites. Your settings, tunings, presets and practice log stay in your browser's local storage. The project is currently free and not for profit. See [privacy.html](privacy.html) for the full statement.

## How it works

The app is plain HTML, CSS and JavaScript with no framework, no build step and no dependencies.

The scripts are grouped by purpose:

| Folder | What is in it |
| --- | --- |
| `js/core/` | What both tools share: saved settings (`settings.js`, the `Storage` and `SettingsStore` classes), page helpers and the `Seg`/`Toggle` controls (`dom.js`), themes, languages and notation, dialogs, help hints, view switching |
| `js/metronome/` | Rhythm maths, sounds, the audio engine, the metronome's settings store, its page and the floating metronome |
| `js/tuner/` | Notes, pitch detection, confidence, the stabiliser, tunings, the tuner's settings store, audio input, engine, model and page |
| `js/locales/` | One table per language |

Translations are tables keyed by the English text (`js/locales/*.js`); `js/core/i18n.js` translates the page as it renders, so the markup and code stay in English, and each language file loads only when it's chosen. Note names in any text (E2, F♯3, B♭1) are rewritten into the chosen notation. Octaves use scientific numbering in every language (middle C is C4, Do4, C4 in German), as most tuners do. To add or correct a language, see [docs/LANGUAGES.md](docs/LANGUAGES.md).

The tuner reads pitch with the McLeod Pitch Method, a time-domain method that measures how the waveform repeats rather than looking for the loudest frequency, so it isn't fooled by strong harmonics. Before that, the room's noise floor is removed from the spectrum; after it, the harmonics are checked so that a low string heard through a phone microphone (which cuts its fundamental) isn't read an octave up. Each reading gets a confidence score from how cleanly it repeats, how far it stands above the room, how harmonic it is and whether consecutive readings agree, and a stabiliser handles each pluck's attack, settling, smoothing and decay. Measured on 162 recordings of real instruments through simulated phone microphones, it reads the right note in 99.5 % or more of the frames (95 % in a noisy room) and a wrong note in 0.3 % or fewer. [docs/TUNER-ALGORITHM.md](docs/TUNER-ALGORITHM.md) explains the algorithm and how to read the tuner; see [docs/TUNER.md](docs/TUNER.md) for the design, the maths, the measurements and the tests, and [docs/TUNER-TESTING.md](docs/TUNER-TESTING.md) for testing it by hand on your own instrument and phone.

The metronome keeps four ideas apart: the time signature (how long a bar is), the beats (how the bar is felt, one click each), the tempo note (what one BPM counts) and the subdivision of each beat. Every duration follows from one rule, *duration = 60 / BPM × note ÷ tempo note*, and every click is placed by one multiplication from an anchor, so nothing drifts. [docs/METRONOME-TIMING.md](docs/METRONOME-TIMING.md) has the model, the maths and how the audio output is tested.

Metronome timing uses the Web Audio API clock with a short look-ahead scheduler, driven by a Web Worker so it stays steady even when the window is in the background. Tempo changes take effect within about a tenth of a second, without skipped or doubled clicks. The visuals follow the audio clock rather than running their own timer.

The floating metronome (`js/metronome/mini.js`) uses the browser's Document Picture-in-Picture window where it exists, and a canvas drawn into a video picture-in-picture window elsewhere; its animation frames keep the beat display moving while the app's own tab is in the background. Text size, Stand mode, the colorblind-safe colors and the left-handed layout are attributes on the page root, applied before the first paint, so the page never flashes at the default first; every font size in the stylesheet is multiplied by one text-size variable.

## Development

```
npx serve .              # run locally from this folder (the one with index.html); the microphone works on localhost
npm test                 # unit, scenario, engine and translation tests, plain node
npm run test:recordings  # the tuner on 165 real recordings (downloads them; needs npm and ffmpeg)
npm run test:browser     # end-to-end in Chrome with a fake microphone (needs Playwright)
npm run build            # optional lean bundle in dist/; locales load on demand
```

`node build.js --all-locales` instead creates one fully self-contained HTML file with every language embedded.

## Feedback

Found a bug or have an idea? Get in touch on [X](https://x.com/segfaultetude) (@segfaultetude), or open an issue here.
