# Changelog

## 3.2.1

### Startup and metronome
- Removed the initial tool picker. The app now opens directly on the metronome, the logo returns there, and the `#tuner` and `#metronome` deep links still work. The first-visit audio prompt is skipped so Play is the first audio gesture.
- Removed **Tuning reference** and **Frequency generator** from the metronome's **Tools** panel. The tuner keeps its own reference-tone controls.
- Added play/pause, a remaining-time counter and Reset to **Practice timer**. Reset or switching the timer off stops the metronome and restores the configured duration; expiry uses the audio clock, including when the tab is in the background.
- Fixed progressive-practice BPM and minute inputs losing focus after the first step, so repeated up/down changes stay fluid.
- Renamed **Sound → Levels** to **Volume level**.

### Hosting
- Kept the static site ready for GitHub Pages with relative paths, `.nojekyll`, the custom-domain `CNAME` and a self-contained `404.html`.

### Tests
- Added browser and engine regressions for startup, removed tools, timer expiry/reset/off behavior, and repeated progressive-practice input changes.

## 3.2.0

The metronome now follows musical time rather than assuming the beat is whatever the time signature's bottom number says. See `docs/METRONOME-TIMING.md`.

### Tempo
- **Tempo note:** choose what BPM counts, from a whole note to a thirty-second, dotted values included. The display reads "♩. = 60", never BPM alone. Notes are drawn by the app itself, so they look right on every computer, with or without a music font.
- Under it, the length of a beat and of a bar in seconds.
- Changing the time signature never changes the tempo. The tempo note a meter is usually counted in (♩. for 6/8) is offered with *Use* and *Keep*, and never applied by itself.
- The Italian tempo marking describes the beat you feel; tap tempo taps beats and works out the BPM for the tempo note.
- In Simple mode the Beats, Tempo note and Count-in settings are hidden; they keep working as set in Advanced.

### Meter
- **Beats:** how the bar is felt, one click each. 6/8 as two dotted beats, six eighths, three quarters or one bar-long beat; 7/8 as 2+2+3, 2+3+2 or 3+2+2; or your own grouping such as 3+3+2 (Advanced).
- 7/8 added to the time signature buttons. The beats sit where they fall in time on the ring and the row, so a long beat looks long.
- The *Pulses / Dotted beats* switch is replaced by Beats.

### Subdivisions and accents
- Subdivisions divide each beat, whatever note it is: the meter's own pulses (three eighths in a ♩. beat), or 2 to 8 equal pulses: duplets, triplets, quadruplets, quintuplets, sextuplets, septuplets and octuplets. Each button names the resulting note for the current beat.
- The accent levels are strong, medium, weak and silent, and they now sound in that order: the strong beat is the highest and loudest (a fifth above the weak beat), the medium beat a tone above the weak one. Before, the default strong beat used the lower warm woodblock, so the medium beat sounded highest. Accents now use the beat's own voice by default; a different accent voice is tuned to sit above the others.

### Timing engine
- Every click is placed by one multiplication from an anchor that moves only when the tempo changes, so nothing accumulates: an hour of 7/8 with quintuplets ends exactly on the grid.
- A tempo change takes effect from the current moment. Before, speeding up late in a slow beat could drop the next click.
- Fixed: the 6/8 dotted beat was labelled ♪. (a dotted eighth) instead of ♩. (a dotted quarter).

### Kept as they were
- Setups saved before 3.2 (settings and presets) are read in the old way and sound exactly as before.

### Tests
- New timing tests and scheduler tests for every case, and browser tests that check the audio output itself: the engine is rendered offline and recorded live, and the clicks are measured in the waveform.

## 3.1.0

The app is now called **Grelova**: in the header, the page and tab titles, the home-screen name, About, the privacy page, the 404 page, the docs and the package name. The logo, the tools and everything you have saved in the browser stay as they were.

## 3.0.0

The app is now called **Tune Up**, with a new logo and app icons. It opens on a start screen, fills the whole window on a computer and has a new, calmer look.

### Start screen
- The first visit asks which tool you need. The choice is kept in your browser, so later visits open that tool straight away; the logo goes back to the choice. `#tuner`, `#metronome` and `#home` in the address open a screen directly.

### Desktop layout
- On screens 1100 px and wider the app fills the window and the page itself doesn’t scroll. The tuner or metronome sits in the middle, its tools on the left (Tune to a frequency, Reference tone, Signal, Recent notes, My tunings; Rhythm, Sound, Practice, Sessions, Tools) and its Simple/Advanced settings on the right. Each side scrolls on its own. The tools are shown in Simple mode too on these screens; on phones and tablets they stay in Advanced. Left-handed swaps the tuner’s sides.

### Look
- Rounded cards with soft shadows, raised segmented controls, iOS-style switches and sliders, and the device’s own typeface (San Francisco on Apple devices) instead of bundled fonts. Selected controls are filled, not lit: the glow on the play and microphone buttons and the metronome ring is gone.
- Hover states and help hints appear instantly, with no delay or fade.

### Themes
- Two themes, named after their accent: **Umber** (Raw Umber, in light and dark) and **Blue** (Ice Blue in dark, Dark Indigo in light); High contrast is unchanged. Settings with a removed palette move to Umber.
- Each theme is a neutral grey page (near-black in dark, light grey in light) with three flat colors from the twelve-color palette, never tinted or shaded. The accent is everything you press: buttons, sliders, switches, the selected choice and the beat that sounds. A second color marks emphasis (strong beats, the accent pattern, in tune) and a third rhythmic detail (subdivisions, the polyrhythm, the pendulum).

### Metronome
- **Beat view** (in the metronome's settings, in Simple and Advanced): Circle, the ring as before, or Row, the bar as a line of balls read left to right with its subdivisions between them; the ball that sounds grows. The choice is saved.
- The beats and subdivision dots on the circle are 1.5 times larger. The pendulum now swings inside the ring, and its setting is hidden in the Row view.

### Project
- The scripts are grouped in `js/core/`, `js/metronome/`, `js/tuner/` and `js/locales/`. Saved settings go through one `Storage` class and one `SettingsStore` base class that both tools' stores extend (`js/core/settings.js`); segmented controls and switches are `Seg` and `Toggle` objects bound to a store key (`js/core/dom.js`). The stylesheet shares one rule for the look, hover, press and selected state of every grey control, and Stand mode scales the readouts through three variables instead of a second set of rules.
- Deployed on GitHub Pages without Jekyll (`.nojekyll`); the Vercel configuration is gone.

### Documentation
- `docs/TUNER-ALGORITHM.md` explains the tuner’s algorithm (the McLeod Pitch Method and what the app adds to it) and how to read what the tuner shows.

## 2.3.0

A Settings panel with accessibility options, a left-handed tuner, a floating metronome and an easier way to make your own tuning.

### Settings
- The palette icon in the header is now a **gear: Settings**. Language and notation, theme and colors, accessibility, the tuner and the metronome each have a section, with shortcuts at the top of the panel.

### Accessibility
- **Text size** from 80 % to 160 %, with − and +. It scales the labels, buttons and help text everywhere; the header stops growing at 115 % so it always fits on a phone.
- **Stand mode**, with its own − and + size (120 % to 200 %): the tuner's gauge, note, frequency and direction and the metronome's ring, tempo and buttons grow so you can read them from a music stand; the settings move below them.
- **High contrast palette** (black, white, bold borders, thicker focus rings), in light and dark. It is listed with the other palettes and has its own switch under Accessibility, which goes back to your previous palette when switched off.
- **Colorblind-safe tuner**: in tune is blue and out of tune is orange (Okabe–Ito colors, distinct for red-green and blue-yellow color blindness), on the needle, band, note, cents, status, string marks, signal quality and the signal view. Arrows and the check mark still carry the direction.

### Tuner
- **Left-handed layout** (switch in the tuner's settings card and in Settings): strings run from highest to lowest, the tuner's settings card moves to the left, the instrument name and Auto/Manual swap sides, and ← → follow the strings as drawn.
- **Create a custom tuning** is now at the top of every instrument in the tuning picker. It starts from that instrument's tuning (the one in use, or its standard), and each string has − and + to move it a semitone, plus Add a string and Remove a string. Lowered strings are spelled as flats (E♭), raised ones as sharps (F♯), in the notation in use. Typing notes still works.

### Metronome
- **Floating metronome** (switch in the quick settings, in Simple and Advanced, and in Settings): a small widget with the beats of the bar (accents shown by size), the time signature, the tempo with − and + (hold to repeat), play/pause and stop, in the colors of the current theme.
  - It **pops out over your other tabs and apps** in a picture-in-picture window. Chrome, Edge, Brave and Opera on computers get the full clickable widget; Chrome on Android and Safari get a live picture of it, with play/pause and ± tempo on the window's media buttons. Firefox can't pop it out.
  - In the page it **docks in a corner** whenever the big metronome is scrolled out of view, for example while editing sounds or practice tools. × switches it off.
  - Starting it from the pop-out while the tuner is open switches the app to the metronome, as the metronome only plays on its own page.

### Other
- "Reset all settings" in the metronome keeps the accessibility, layout and floating-metronome choices.
- All new text is translated into Spanish, German, Italian, French and Dutch, with British spelling (colour, colour-blind) in British English.
- Tests: new browser tests for Settings (text size, Stand mode, high contrast, colorblind-safe colors, saved and restored before the first paint), the left-handed layout and arrow keys, the custom tuning editor (including German notation), the floating metronome (pop-out window and dock), and layouts at 160 % text with Stand mode at 200 % from 320 px phones to desktop. The palette contrast test covers High contrast.

## 2.2.0

Louder sound, and the whole app in six languages, each with its own music notation.

### Sound
- **Volume up to 200 %.** Master volume (metronome and tuning tones) and the tuner's reference tone now go to 200 %. Measured: at 200 % the click is about 8 dB louder than 2.1 at its 80 % default (close to twice as loud to the ear) and never exceeds full scale, even with accents, subdivisions and polyrhythm stacked.
- A limiter and a soft safety clipper at the end of the chain keep loud settings clean instead of distorting. The default is now 100 %.

### Languages and notation
- **English, Spanish, German, Italian, French and Dutch**, for the tuner, the metronome, every help hint, message and the privacy page. The first visit follows your browser's language; change it under Preferences › Language. British English (colour, crotchet, practise) is its own option.
- **Notation follows the language**: C D E F G A B in English, Do Re Mi Fa Sol La Si in Spanish, Italian and French, German letters with H for B and B for B♭ (Fis, Es, As…), Dutch letters with Bes, Cis, Es… Note values too: quarter note, crotchet, negra, semiminima, noire, Viertelnote, kwartnoot.
- **Another notation without changing the language** (Preferences › Music notation): for example Spanish with German notation, or British English with German notation. The language's own name is shown in parentheses: note names with the notation first, "H (Si)", "Fis (Fa♯)"; note values with your language first, "negra (Viertelnote)", "crotchet (Viertelnote)". Nothing is added when the names only differ by an accent (Re, Ré).
- The tuner's strings, big note, targets, tone generator and the custom tuning editor all use the chosen notation; the editor also accepts notes typed in it (Si3, Fis2, Bes1) as well as English.
- Octaves keep scientific numbering (middle C is C4) in every language. Italian tempo markings, brand names and the app's name stay as they are.
- Settings from earlier versions carry over: "American", "British" and "both" note names become English, British English, and English with British notation.

### Tests and docs
- Translation tests: every language has the same keys and placeholders, every string on the page and in the code is translated, notes in text are converted with the right glosses. Notation tests for every system, parsing and migration. A browser test switches to Spanish with German notation and back. A volume test checks the clamp and that the safety curve never reaches full scale.
- `docs/LANGUAGES.md`: how translation works and how to add a language.

## 2.1.0

The app is now called **Metronome & Tuner** (same logo), and the tuner's audio processing has been rebuilt for phones, low strings and noisy rooms.

### Tuner
- **Low strings through phone microphones.** The detector removes the room's noise floor from the spectrum before looking for the period, and checks the harmonics: a low E whose fundamental the microphone has cut is no longer read an octave up, and low rumble no longer pulls a reading down.
- **Confidence instead of a single threshold.** Each reading is scored from how cleanly it repeats, how far it stands above the room, how harmonic it is and whether consecutive readings agree. A low E in a noisy room, which 2.0 often left at "Listening…", is now read.
- **Steadier and more honest display.** Each pluck is detected: its attack is skipped, the reading appears at once, and "In tune" waits until the attack has settled ("Settling…"). Smoothing follows real changes, such as a turned peg, within a few cents, and stays still on jitter.
- **"In tune" holds** while you stay within the tolerance, without flickering at the edge.
- **"Pluck again"** when a note has decayed into the room, keeping the last good reading dimmed, instead of a reading that wanders.
- **Signal quality** shown as three small bars next to the level meter.
- **Microphone settings checked.** Echo cancellation, noise suppression and automatic gain are still requested off; the app now reads back what the browser actually applied, tries again if needed, adapts, and says so under Advanced › Microphone.
- The analysis window is chosen by the instrument (about 170 ms when it goes below 160 Hz) instead of changing mid-note.
- Measured on 162 recordings of real instruments through five simulated microphones: wrong-note frames fell from 2.2 % to 0.2 % (studio) and from 1.3 % to 0.3 % (phone); in a noisy room, right-note frames rose from 83 % to 95 % and notes never found fell from 20 to 0. YIN was evaluated on the same recordings and measured worse; details in `docs/TUNER.md`.

### Both tools
- **Switching stops the tool you leave.** Going to the tuner stops the metronome completely (as its Stop button does), and going to the metronome turns the microphone off. Neither restarts by itself when you come back. The dot that showed the metronome still playing is gone, since it no longer can.
- Renamed to **Metronome & Tuner** in the title, About, the home-screen name, the privacy page and the docs.

### Tests and docs
- New suites: the stabiliser and confidence rules; the whole chain on the six guitar strings (E2 82.4069, A2 110, D3 146.832, G3 195.998, B3 246.942, E4 329.628 Hz) synthesised as real, slightly inharmonic strings, clean, through a phone microphone, soft and hard, attack and decay, in noise, with octave traps and ±4/10/30 ¢ offsets at every tolerance; 165 real recordings (`npm run test:recordings`); browser tests for a low E through a phone microphone, "Pluck again" and tool switching.
- `docs/TUNER-TESTING.md`: a repeatable manual test on real instruments, phones and desktops.

## 2.0.0

The app is now a tuner and a metronome, and it opens on the tuner.

### Added
- **Chromatic tuner.** Detects every note from B0 (31 Hz) to C8 with the McLeod Pitch Method, a time-domain method that isn't fooled by strong harmonics or weak low fundamentals. Shows the note and octave, measured and target frequency, the difference in Hz and cents, and "tune up / tune down / in tune" in words, arrows and colour.
- **Instruments:** guitar (11 tunings, including Drop D, half step down, D standard, open tunings, DADGAD and 7-string), bass (4, 5 and 6-string), violin, viola, cello, double bass, ukulele, mandolin and banjo. Auto mode follows the string you play; Manual mode tunes the one you pick. Strings brought in tune are marked.
- **Custom tunings** for any instrument with up to 12 strings, saved in the browser.
- **Advanced mode for the tuner:** reference pitch (A4 = 400–480 Hz), tune to a typed frequency, tolerance ±1–10 cents, measurement table, reference tone generator (sine or triangle), live signal view, sensitivity, sharp or flat spelling, microphone picker and a session list of tuned notes. Temperament is equal temperament, built so others can be added.
- **Tuner and Metronome switch:** in the header on wide screens, a bottom bar on phones. `#metronome` in the address opens the metronome directly, and the home-screen icon offers both as shortcuts. A dot on the Metronome tab shows when it is still playing.
- **Luthier palette** (walnut, brass and ice blue), now the default. Visitors still on the old default move to it once; the palette can be changed in Preferences as before.
- **Fraunces**, a self-hosted serif, for the app name, dialog titles, the tuning name and the motto.
- Keeps the screen awake while the tuner listens.
- A self-contained `404.html` and `.nojekyll` for GitHub Pages; a Content-Security-Policy that blocks connections to other sites.
- Tests: note maths, pitch detection on synthetic signals (including an octave-error sweep over every note), the tuner's model, presets and storage, microphone handling with fakes, and an end-to-end browser suite with a fake microphone. `docs/TUNER.md` documents the design.

### Changed
- The privacy statement describes the microphone: used only while listening, analysed on the device, never recorded or sent, released when you stop, switch, hide the page or after five idle minutes.
- The in-app privacy text now matches `privacy.html` again (GitHub Pages hosting).
- The header shows the logo without the name; the app name is in About.
- The first-visit "Enable audio" prompt appears when the metronome is first opened, not over the tuner.
- Metronome keyboard shortcuts work while the metronome is shown; the shortcuts dialog lists both tools.
- `vercel.json` allows the microphone for the site itself (`microphone=(self)`), which the tuner needs.
- `build.js` also inlines scripts with hyphens in their names.

## 1.4.0

### Added
- New logo: a metronome with a swinging pendulum in front of a coral sun. It appears next to the app name, in the About dialog and on the privacy page; its outline and background adapt to every palette in light and dark.
- `icons/logo.svg` (transparent, for light backgrounds) and `icons/favicon.svg` (on a cream tile, readable on light and dark browser tabs), plus PNG and `.ico` fallbacks for older browsers and new home-screen icons.

## 1.3.0

### Added
- Six colour palettes, each in light and dark: Studio, Nocturne, Pastorale, Rosewood, Ebony and Ivory, Lilac. Pick them in Preferences (the palette button in the top bar).
- Theme can follow the device's light/dark setting automatically ("Auto").
- Note names in American (quarter note, eighth, sixteenth), British (crotchet, quaver, semiquaver) or both. Every place that names a note follows the setting: subdivision buttons, time-signature and beat-unit hints, swing/dotted hints, voice rows, presets and the practice log. The first-run default comes from the browser language (en-GB, en-AU… → British; en-US, en-CA → American; anything else → both).

### Changed
- All colours now come from one table in `js/core/themes.js`; a test checks every palette for readable contrast (WCAG).
- The theme is applied before the page draws, so there's no flash of the wrong colours on load.
- The slider fill variable now has a CSS default, so editors no longer report "--fill cannot be resolved".

## 1.2.0

### Added
- Feedback button beside the help button: opens X to report bugs, suggest features or get in touch, plus a "Copy app details" button for bug reports.
- About dialog with the version number, opened by clicking the app name or "About" in the footer.
- Privacy dialog and a standalone privacy page (`/privacy`): not for profit, no trackers, ads, cookies or data collection.
- "Made for musicians, by a musician" in the footer and the About dialog.
- Home-screen icons and a web app manifest for phones and tablets.

### Changed
- The Outfit typeface is now served with the app instead of from Google Fonts, so the app makes no third-party requests.
- Responsive layout reworked for phones, iPads and tablets: two columns from tablet width, the ring and tempo number scale with the space available, landscape phones fit on one screen, larger touch targets, no zoom when tapping text fields on iPhone and iPad, and dialogs open as bottom sheets on phones.
- Keyboard shortcuts pause while a dialog is open.

## 1.1.0

### Fixed
- **Tempo jumping to 60 BPM (or another value).** The tempo trainer and progressive practice forced their own start tempo on Play, and they were invisible in Simple mode. Now the tempo you set is what plays: with the trainer on, the main tempo is its start tempo; with progressive practice on, the tempo controls edit the current stage. Active tools appear as pills under the clocks in every mode, each with × to switch it off.
- **Tempo changes lagging at slow tempos.** A change used to wait for the whole current beat. The new scheduler applies it within ~0.12 s.
- **Glitches when switching windows.** Browsers throttle main-thread timers in background windows, so beats were scheduled late and then fired in bursts; the visual queue also piled up and froze the page on return. The scheduler now runs on a Web Worker clock, skips (rather than bunches) anything already missed, and drops stale visual events.
- **Voice roles in the Sound tab appearing not to change.** The role switcher was a hidden mode with an almost invisible selected state, and the Subdivision and Polyrhythm voices are silent unless those features are on. Each role now has its own row, a status line saying whether it is currently heard, and a separate Listen gallery that only previews.
- **Sound dying until reload.** Scheduler errors could stop the clock; suspended/interrupted audio was never resumed; settings saved by older versions could carry invalid values. The clock now survives errors, audio is resumed automatically or with one tap, a watchdog rebuilds a stalled audio device, and saved settings are validated on load.
- **Polyrhythm sounding in silent bars.** Polyrhythm pulses checked the silent-bar state at the wrong moment, so one pulse leaked into each silent bar and went missing from the playing bar. Beats, subdivisions and polyrhythm now share one grid and one silent-bar decision.
- Repeated "target reached" messages; practice timer not stopping while the window was in the background; Space activating a focused button as well as play/pause; mobile top bar overflowing.

### Added
- Help hints: hover, focus or tap any control for a short explanation. Toggle with the ? button or H.
- Pause and resume now continue a progressive practice where it left off; Stop returns to the program's start tempo.
- Engine test suite (`tests/engine.test.js`) that runs the scheduler against a simulated audio clock.
