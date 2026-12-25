/* Run: npm run test:browser   (needs Playwright: `npm i -D playwright && npx playwright install chromium`,
   or set PLAYWRIGHT_MODULE to an installed copy and CHROME_PATH to a Chrome/Chromium binary)

   End-to-end tests in a real browser:
     • the app is served under a sub-path, exactly like a GitHub Pages project site
       (https://user.github.io/repo/), and any missing asset or request to another site fails;
     • Chrome's fake microphone plays recorded notes with known pitches, so the whole chain —
       getUserMedia → Web Audio → detector → tracker → model → page — is checked;
     • a low E through a simulated phone microphone, "Pluck again" as a note dies, the signal
       quality indicator and the microphone-processing report;
     • permission denied, no microphone, stop/release, view switching (each tool stops when
       you leave it and stays stopped), presets, custom tunings, Simple/Advanced, reference
       pitch, the metronome (regression), and layout from 320 px to desktop with no
       horizontal overflow.
   Screenshots go to tests/screenshots/ (not committed). */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const assert = require('assert');
let pw;
try { pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright'); }
catch (e) { console.error('Playwright is needed for the browser tests: npm i -D playwright && npx playwright install chromium'); process.exit(1); }

const ROOT = path.join(__dirname, '..');
const BASE = '/grelova/';
const SHOTS = path.join(__dirname, 'screenshots');
const FIX = fs.mkdtempSync(path.join(os.tmpdir(), 'tuner-audio-'));
process.argv[2] = FIX; require('./make-audio.js');
fs.mkdirSync(SHOTS, { recursive: true });

/* ---- static server, mounted under BASE like GitHub Pages ---- */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const misses = [];
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (!url.startsWith(BASE)) { if (url !== '/favicon.ico') misses.push(url); res.writeHead(404); return res.end(); }
  let rel = url.slice(BASE.length);
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    if (!/favicon\.ico$/.test(url)) misses.push(url);
    res.writeHead(404, { 'Content-Type': 'text/html' }); return res.end(fs.readFileSync(path.join(ROOT, '404.html')));
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const tests = [];
const t = (name, fn) => tests.push([name, fn]);
let ORIGIN;

async function open({ audio = null, viewport = { width: 390, height: 844 }, mobile = true, scheme = 'dark', init = null, grant = true, hash = '#tuner' } = {}) {
  const args = ['--autoplay-policy=no-user-gesture-required'];
  if (audio) args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${path.join(FIX, audio)}`);
  const browser = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args });
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, colorScheme: scheme, permissions: grant && audio ? ['microphone'] : [] });
  const page = await ctx.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('request', (r) => { if (!r.url().startsWith(ORIGIN) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) problems.push('third-party request: ' + r.url()); });
  await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  if (init) await page.addInitScript(init);
  await page.goto(ORIGIN + BASE + hash, { waitUntil: 'networkidle' });
  const done = async () => {
    const csp = await page.evaluate(() => window.__csp);
    await browser.close();
    assert.deepEqual(problems, [], 'browser problems');
    assert.deepEqual(csp, [], 'content-security-policy violations');
  };
  return { browser, page, done };
}
const read = (page) => page.evaluate(() => ({
  state: tuner.engine.state,
  note: document.querySelector('#noteName').textContent,
  hz: parseFloat(document.querySelector('#hzNow').textContent),
  cents: parseFloat(document.querySelector('#centsNow').textContent.replace('−', '-')),
  status: document.querySelector('#tuneStatusText').textContent,
  active: Array.from(document.querySelectorAll('.string.active')).map((b) => b.textContent),
  tuned: Array.from(document.querySelectorAll('.string.tuned')).map((b) => b.textContent),
}));
const listen = async (page, ms = 2500) => { await page.click('#micBtn'); await page.waitForTimeout(ms); return read(page); };

t('opens directly on the metronome; deep links and the logo still work', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false, hash: '' });
  assert.equal(await page.evaluate(() => document.body.dataset.view), 'metronome');
  assert.ok(await page.isVisible('#view-metronome'));
  assert.ok(!(await page.isVisible('#view-tuner')));
  assert.equal(await page.$('#view-home'), null, 'the tool picker is gone');
  assert.equal(await page.title(), 'Grelova');
  assert.equal(await page.textContent('#about-title'), 'Grelova');
  assert.equal(await page.evaluate(() => typeof MN.tuner), 'undefined', 'the hidden tuner is initialized lazily');
  await page.screenshot({ path: path.join(SHOTS, 'desktop-metronome-start.png') });
  await page.click('[data-view-btn="tuner"]');
  assert.equal(await page.evaluate(() => document.body.dataset.view), 'tuner');
  assert.equal(await page.evaluate(() => typeof MN.tuner), 'object', 'opening the tuner initializes it');
  assert.ok(await page.isVisible('#gauge'));
  await page.click('.brand-btn');
  assert.equal(await page.evaluate(() => document.body.dataset.view), 'metronome', 'the logo returns to the metronome');
  await page.goto(ORIGIN + BASE + '#tuner', { waitUntil: 'networkidle' });
  assert.equal(await page.evaluate(() => document.body.dataset.view), 'tuner', 'the tuner deep link still works');
  assert.equal(await page.evaluate(() => typeof MN.tuner), 'object', 'the tuner deep link initializes the tuner');
  await page.screenshot({ path: path.join(SHOTS, 'desktop-tuner.png') });
  await done();
});
t('metronome tools keep tuner-only cards out and use the volume label', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false, hash: '#metronome',
    init: () => localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false, mode: 'advanced', panel: 'tools' })) });
  assert.equal(await page.$('#refSw'), null);
  assert.equal(await page.$('#genSw'), null);
  assert.equal(await page.$('#refFreq'), null);
  assert.equal(await page.$('#genSlider'), null);
  assert.equal(await page.locator('#markingTable').evaluate((el) => el.closest('.card').querySelector('h3').textContent), 'Tempo markings');
  await page.evaluate(() => metronome.store.set({ panel: 'sound' }));
  assert.equal(await page.locator('#levels').evaluate((el) => el.closest('.card').querySelector('h3').textContent), 'Volume level');
  await done();
});

t('desktop: the whole window, tool in the middle, tools on the left and settings on the right, each column scrolling on its own', async () => {
  for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080]]) {
    for (const mode of ['simple', 'advanced']) {
      const { page, done } = await open({ viewport: { width: w, height: h }, mobile: false, init: () => { localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false })); localStorage.setItem('metronome.v1.audioOk', '1'); } });
      await page.evaluate((m) => metronome.store.set({ mode: m }), mode);
      for (const view of ['tuner', 'metronome']) {
        await page.evaluate((v) => MN.views.show(v), view);
        await page.waitForTimeout(150);
        const g = await page.evaluate((v) => {
          const sec = document.querySelector('#view-' + v), r = (el) => el.getBoundingClientRect();
          const face = sec.querySelector('.face, .tuner-face'), tools = sec.querySelector('.tools'), quick = sec.querySelector('.quick');
          return { sh: document.documentElement.scrollHeight, h: innerHeight, sw: document.documentElement.scrollWidth, w: innerWidth,
            tools: r(tools), face: r(face), quick: r(quick), toolsScrolls: getComputedStyle(tools).overflowY, toolsOver: tools.scrollHeight > tools.clientHeight };
        }, view);
        const tag = `${w}×${h} ${mode} ${view}`;
        assert.ok(g.sh <= g.h && g.sw <= g.w, `${tag}: the page scrolls (${g.sw}×${g.sh} in ${g.w}×${g.h})`);
        assert.ok(g.tools.right <= g.face.left && g.face.right <= g.quick.left, `${tag}: tools | tool | settings`);
        assert.ok(Math.abs((g.face.left + g.face.right) / 2 - g.w / 2) < 30, `${tag}: the tool is centred`);
        assert.ok(g.tools.width > 200, `${tag}: the tools are shown`);
        assert.equal(g.toolsScrolls, 'auto', `${tag}: the tools column scrolls`);
      }
      if (mode === 'advanced' && w === 1440) for (const v of ['tuner', 'metronome']) { await page.evaluate((x) => MN.views.show(x), v); await page.screenshot({ path: path.join(SHOTS, `desktop-${v}-advanced.png`) }); }
      await done();
    }
  }
});
t('tablet: scrolling tools does not overlap the settings column', async () => {
  for (const [w, h] of [[768, 1024], [1024, 768]]) {
    const { page, done } = await open({ viewport: { width: w, height: h }, mobile: true,
      init: () => localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false, mode: 'advanced' })) });
    for (const view of ['tuner', 'metronome']) {
      await page.evaluate((v) => MN.views.show(v), view);
      await page.evaluate((v) => {
        const tools = document.querySelector('#view-' + v + ' .tools');
        scrollTo(0, tools.getBoundingClientRect().top + scrollY + 100);
      }, view);
      await page.waitForTimeout(50);
      const overlaps = await page.evaluate((v) => {
        const section = document.querySelector('#view-' + v);
        const a = section.querySelector('.quick').getBoundingClientRect();
        const b = section.querySelector('.tools').getBoundingClientRect();
        return Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
      }, view);
      assert.ok(!overlaps, `${w}×${h} ${view}: tools overlap the sticky settings card`);
    }
    await done();
  }
});
t('low E, 12 ¢ flat: E2, −12 ¢, "Tune up", low E string selected automatically', async () => {
  const { page, done } = await open({ audio: 'e2-flat.wav' });
  const r = await listen(page);
  assert.equal(r.state, 'listening'); assert.equal(r.note, 'E2');
  assert.ok(Math.abs(r.cents + 12) <= 1.5, 'cents ' + r.cents);
  assert.ok(Math.abs(r.hz - 81.84) <= 0.1, 'Hz ' + r.hz);
  assert.match(r.status, /^Tune up/); assert.deepEqual(r.active, ['E2']);
  await page.screenshot({ path: path.join(SHOTS, 'phone-e2-flat.png') });
  await done();
});
t('low E through a phone microphone (fundamental cut ~25 dB, room noise): E2, not E3', async () => {
  const { page, done } = await open({ audio: 'e2-phone.wav' });
  await page.evaluate(() => metronome.store.set({ mode: 'advanced', help: false }));
  const r = await listen(page, 2500);
  assert.equal(r.note, 'E2'); assert.ok(Math.abs(r.cents) <= 4, 'cents ' + r.cents);
  assert.deepEqual(r.active, ['E2']);
  assert.match(await page.getAttribute('#sigQuality', 'data-q'), /good|fair/, 'signal quality shown');
  assert.match(await page.textContent('#micProc'), /Raw sound|asked|requested/, 'processing reported');
  await page.screenshot({ path: path.join(SHOTS, 'phone-e2-through-phone-mic.png') });
  await done();
});
t('a note that dies away: "Pluck again", the last reading kept and dimmed', async () => {
  const { page, done } = await open({ audio: 'a2-decay.wav' });
  await page.click('#micBtn');
  await page.waitForFunction(() => document.querySelector('#noteName').textContent === 'A2', null, { timeout: 4000 });
  await page.waitForFunction(() => document.querySelector('#tuneStatusText').textContent === 'Pluck again', null, { timeout: 6000 });
  assert.equal(await page.textContent('#noteName'), 'A2');
  assert.equal(await page.getAttribute('#gaugeWrap', 'data-state'), 'hold');
  await page.screenshot({ path: path.join(SHOTS, 'phone-pluck-again.png') });
  await done();
});
t('A2 in tune: "In tune", string marked done', async () => {
  const { page, done } = await open({ audio: 'a2-intune.wav' });
  const r = await listen(page, 3000);
  assert.equal(r.note, 'A2'); assert.ok(Math.abs(r.cents) <= 1, 'cents ' + r.cents);
  assert.equal(r.status, 'In tune'); assert.deepEqual(r.tuned, ['A2']);
  await done();
});
t('5-string bass low B (31 Hz), 8 ¢ sharp', async () => {
  const { page, done } = await open({ audio: 'b0-bass.wav' });
  await page.evaluate(() => tuner.store.set({ tuningId: 'bass-5-standard' }));
  const r = await listen(page, 3000);
  assert.equal(r.note, 'B0'); assert.ok(Math.abs(r.cents - 8) <= 2, 'cents ' + r.cents);
  assert.deepEqual(r.active, ['B0']); assert.match(r.status, /^Tune down/);
  await done();
});
t('reference pitch: 442 Hz is +7.9 ¢ at A4 = 440 and in tune at A4 = 442', async () => {
  const { page, done } = await open({ audio: 'a4-442.wav' });
  await page.evaluate(() => { metronome.store.set({ mode: 'advanced' }); tuner.store.set({ tuningId: 'violin-standard' }); });
  let r = await listen(page);
  assert.equal(r.note, 'A4'); assert.ok(Math.abs(r.cents - 7.85) <= 1, 'cents ' + r.cents);
  await page.click('#a4Picks .chip[data-v="442"]');
  await page.waitForTimeout(800);
  r = await read(page);
  assert.equal(r.note, 'A4'); assert.ok(Math.abs(r.cents) <= 1); assert.equal(r.status, 'In tune');
  await page.fill('#a4Input', '999'); await page.press('#a4Input', 'Enter');
  assert.equal(await page.evaluate(() => tuner.store.get().a4), 442, 'out-of-range reference rejected');
  await done();
});
t('a typed target frequency is measured in cents', async () => {
  const { page, done } = await open({ audio: 'a4-442.wav' });
  await page.evaluate(() => metronome.store.set({ mode: 'advanced' }));
  await page.fill('#freqInput', '432'); await page.press('#freqInput', 'Enter');
  const r = await listen(page);
  const expected = 1200 * Math.log2(442 / 432);
  assert.ok(Math.abs(r.cents - expected) <= 1, `cents ${r.cents} vs ${expected.toFixed(1)}`);
  assert.match(await page.textContent('#targetLine'), /432\.00 Hz/);
  await done();
});
t('silence: no note, a prompt to play', async () => {
  const { page, done } = await open({ audio: 'silence.wav' });
  const r = await listen(page, 1500);
  assert.equal(r.note, ''); assert.equal(r.status, 'Play any string');
  await done();
});
t('stop and leaving the tuner both release the microphone', async () => {
  const { page, done } = await open({ audio: 'a2-intune.wav', init: () => {
    const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.__streams = [];
    navigator.mediaDevices.getUserMedia = async (c) => { const s = await orig(c); window.__streams.push(s); return s; };
  } });
  await listen(page, 800);
  await page.click('#micBtn'); await page.waitForTimeout(200);
  assert.deepEqual(await page.evaluate(() => window.__streams.map((s) => s.getTracks().every((x) => x.readyState === 'ended'))), [true]);
  await listen(page, 800);
  await page.click('[data-view-btn="metronome"]'); await page.waitForTimeout(300);
  assert.deepEqual(await page.evaluate(() => window.__streams.map((s) => s.getTracks().every((x) => x.readyState === 'ended'))), [true, true]);
  assert.equal(await page.evaluate(() => tuner.engine.state), 'idle');
  await done();
});
t('permission denied and no microphone: clear message, retry offered', async () => {
  for (const [name, re] of [['NotAllowedError', /blocked/i], ['NotFoundError', /No microphone/]]) {
    const { page, done } = await open({ init: `navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', '${name}'));` });
    await page.click('#micBtn'); await page.waitForTimeout(300);
    assert.ok(await page.isVisible('#tunerAlert'), name);
    assert.match(await page.textContent('#tunerAlertText'), re);
    assert.ok(await page.isVisible('#tunerRetry'));
    assert.equal(await page.getAttribute('#micBtn', 'aria-pressed'), 'false');
    await page.screenshot({ path: path.join(SHOTS, `phone-${name}.png`) });
    await done();
  }
});
t('instrument picker: choose violin; the choice survives a reload', async () => {
  const { page, done } = await open();
  await page.click('#tuningBtn');
  await page.click('#instPicks .chip:has-text("Violin")');
  await page.click('.tuning-row:has-text("Standard")');
  await page.waitForTimeout(300);
  assert.deepEqual(await page.$$eval('.string', (b) => b.map((x) => x.textContent)), ['G3', 'D4', 'A4', 'E5']);
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.textContent('#tuningInst'), 'Violin');
  await done();
});
t('custom tuning: validate, save, select, survive a reload, delete', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false });
  await page.evaluate(() => metronome.store.set({ mode: 'advanced', help: false }));
  await page.click('#newTuning');
  await page.fill('#edName', 'Baritone guitar');
  await page.fill('#edNotes', 'B1 E2 A2 D3 F#3 H2');
  await page.click('#edSave');
  assert.match(await page.textContent('#edErrors'), /H2/);
  await page.fill('#edNotes', 'B1 E2 A2 D3 F#3 B3');
  await page.click('#edSave'); await page.waitForTimeout(300);
  assert.equal(await page.textContent('#tuningName'), 'Baritone guitar');
  await page.reload({ waitUntil: 'networkidle' });
  assert.deepEqual(await page.$$eval('.string', (b) => b.map((x) => x.textContent)), ['B1', 'E2', 'A2', 'D3', 'F♯3', 'B3']);
  page.on('dialog', (d) => d.accept());
  await page.click('#myTunings button:has-text("Edit")');
  await page.click('#edDelete'); await page.waitForTimeout(300);
  assert.equal(await page.textContent('#tuningName'), 'Standard');
  await done();
});
t('Simple and Advanced: professional controls only in Advanced', async () => {
  const { page, done } = await open();
  assert.ok(!(await page.isVisible('#a4Input')) && !(await page.isVisible('#scope')));
  await page.click('#modeSeg button[data-mode="advanced"]');
  assert.ok(await page.isVisible('#a4Input') && await page.isVisible('#scope') && await page.isVisible('#toneSw'));
  await page.click('#modeSeg button[data-mode="simple"]');
  assert.ok(!(await page.isVisible('#a4Input')));
  await done();
});
t('feedback, About (version) and privacy are one tap away', async () => {
  const { page, done } = await open();
  await page.click('#feedbackBtn');
  assert.equal(await page.getAttribute('#xLink', 'href'), 'https://x.com/segfaultetude');
  assert.equal(await page.$$eval('#feedback-dlg .contact a', (a) => a.length), 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.click('.foot [data-open="about"]');
  assert.equal(await page.textContent('#appVersion'), await page.evaluate(() => MN.APP.version));
  await page.click('#about-dlg button[data-open="privacy"]');
  assert.match(await page.textContent('#privacy-dlg'), /never recorded, stored or sent/);
  await done();
});
t('practice timer has a synchronized play/pause button and countdown', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false, hash: '#metronome',
    init: () => {
      localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false, mode: 'advanced', panel: 'practice', timer: { enabled: false, minutes: 0, seconds: 5, notify: false } }));
      localStorage.setItem('metronome.v1.audioOk', '1');
    } });
  assert.equal(await page.textContent('#timerCounter'), '00:05');
  await page.click('#timerPlay');
  await page.waitForFunction(() => metronome.engine.running, null, { timeout: 3000 });
  assert.equal(await page.evaluate(() => metronome.store.get().timer.enabled), true);
  assert.equal(await page.getAttribute('#timerPlay', 'aria-label'), 'Pause');
  await page.waitForTimeout(1100);
  assert.notEqual(await page.textContent('#timerCounter'), '00:05');
  await page.click('#timerPlay');
  await page.waitForFunction(() => !metronome.engine.running, null, { timeout: 3000 });
  const paused = await page.textContent('#timerCounter');
  await page.waitForTimeout(300);
  assert.equal(await page.textContent('#timerCounter'), paused, 'pause preserves the remaining time');
  await page.click('#timerPlay');
  await page.waitForFunction(() => metronome.engine.running, null, { timeout: 3000 });
  await page.click('#timerReset');
  await page.waitForFunction(() => !metronome.engine.running, null, { timeout: 3000 });
  assert.equal(await page.textContent('#timerCounter'), '00:05', 'reset restores the full countdown');
  assert.equal(await page.evaluate(() => metronome.engine.practiceElapsed()), 0, 'reset clears the run');
  await page.waitForTimeout(300);
  assert.equal(await page.textContent('#timerCounter'), '00:05', 'reset stays paused at the configured time');
  await page.click('#timerPlay');
  await page.waitForFunction(() => metronome.engine.running, null, { timeout: 3000 });
  await page.waitForTimeout(1100);
  assert.notEqual(await page.textContent('#timerCounter'), '00:05', 'play starts a fresh countdown');
  await page.click('[data-toggle="timer"]');
  await page.waitForFunction(() => !metronome.engine.running, null, { timeout: 3000 });
  assert.equal(await page.evaluate(() => metronome.store.get().timer.enabled), false);
  assert.equal(await page.textContent('#timerCounter'), '00:05', 'switching off restores the configured time');
  await page.waitForTimeout(300);
  assert.equal(await page.textContent('#timerCounter'), '00:05', 'switching off stays paused');
  await done();
});

t('polyrhythm is a custom Practice chip that keeps the selected meter and tempo', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false, hash: '#metronome',
    init: () => localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false, mode: 'advanced', panel: 'practice', bpm: 120, tempoNote: 'q', sig: { num: 4, den: 4 }, grouping: [1, 1, 1, 1], poly: { enabled: true, against: 3 } })) });
  const controls = await page.evaluate(() => ({
    first: document.querySelector('[data-panel="practice"] .panel-grid').firstElementChild.id,
    presets: document.querySelectorAll('#ratioPicks').length,
    max: document.querySelector('[data-stepper="poly.against"]').dataset.max,
  }));
  assert.deepEqual(controls, { first: 'fPoly', presets: 0, max: '30' });
  await page.evaluate(() => document.querySelector('#sigPicks [data-num="6"][data-den="4"]').click());
  assert.deepEqual(await page.evaluate(() => {
    const s = metronome.store.get();
    return { sig: s.sig, bpm: s.bpm, tempoNote: s.tempoNote, grouping: s.grouping, poly: s.poly };
  }), { sig: { num: 6, den: 4 }, bpm: 120, tempoNote: 'q', grouping: [1, 1, 1, 1, 1, 1], poly: { enabled: true, against: 3 } });
  const input = page.locator('[data-stepper="poly.against"] input');
  await input.fill('31'); await input.press('Enter');
  assert.equal(await page.evaluate(() => metronome.store.get().poly.against), 30, 'the stepper caps custom pulses at 30');
  await done();
});

t('progressive BPM and minute inputs keep stepping without losing focus', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false, hash: '#metronome',
    init: () => localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false, mode: 'advanced', panel: 'practice', progressive: { enabled: true, stages: [{ bpm: 60, seconds: 120 }, { bpm: 65, seconds: 120 }] } })) });
  const stage = page.locator('#stages .stage').first();
  const bpm = stage.locator('input').nth(0), mins = stage.locator('input').nth(1);
  const spin = async (input, up) => {
    const box = await input.boundingBox();
    await page.mouse.click(box.x + box.width - 15, box.y + (up ? 10 : box.height - 10));
  };
  for (let i = 0; i < 3; i++) await spin(bpm, true);
  assert.equal(await bpm.inputValue(), '63');
  assert.equal(await page.evaluate(() => metronome.store.get().progressive.stages[0].bpm), 63);
  assert.equal(await bpm.evaluate((el) => document.activeElement === el), true, 'BPM input keeps focus');
  for (let i = 0; i < 3; i++) await spin(mins, true);
  assert.equal(await mins.inputValue(), '2.75');
  assert.equal(await page.evaluate(() => metronome.store.get().progressive.stages[0].seconds), 165);
  assert.equal(await mins.evaluate((el) => document.activeElement === el), true, 'minutes input keeps focus');
  await done();
});

t('metronome still works: plays, keys, deep link', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false, hash: '#metronome' });
  assert.equal(await page.evaluate(() => document.body.dataset.view), 'metronome');
  if (await page.isVisible('#gate')) await page.click('#gateBtn');
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.evaluate(() => metronome.store.get().bpm), 101);
  await page.keyboard.press('Space'); await page.waitForTimeout(1200);
  assert.ok(await page.evaluate(() => metronome.engine.running));
  await page.screenshot({ path: path.join(SHOTS, 'desktop-metronome.png') });
  await page.click('[data-view-btn="tuner"]');
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.evaluate(() => metronome.store.get().bpm), 101, 'metronome keys are inactive on the tuner');
  await done();
});
t('beat view: the circle with bigger balls, or a row of balls where the sounding one grows', async () => {
  for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
    const { page, done } = await open({ viewport: { width: w, height: h }, mobile, hash: '#metronome', init: () => { localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false, palette: 'blue', mode: 'advanced' })); localStorage.setItem('metronome.v1.audioOk', '1'); } });
    const geo = () => page.evaluate(() => ({ box: document.querySelector('#ring').getAttribute('viewBox'), r: +document.querySelector('.beat-marker.strong').getAttribute('r'), n: document.querySelectorAll('.beat-marker').length, row: document.querySelector('#ringWrap').classList.contains('row-view') }));
    let g = await geo();
    assert.deepEqual([g.box, g.n, g.row], ['0 0 400 400', 4, false]);
    assert.equal(g.r, 19.5, 'circle: the strong beat is 1.5× its old radius of 13');
    await page.click('#beatViewSeg [data-v="row"]');
    g = await geo();
    assert.deepEqual([g.box, g.n, g.row], ['0 0 400 78', 4, true]);
    assert.equal(await page.evaluate(() => metronome.store.get().beatView), 'row');
    await page.keyboard.press('Space');
    const grew = await page.waitForFunction(() => { const m = document.querySelector('.beat-marker.on'); return m && getComputedStyle(m).transform !== 'none'; }, null, { timeout: 3000 }).then(() => true, () => false);
    assert.ok(grew, 'the ball that sounds grows');
    const off = await page.evaluate(() => { const c = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }; const m = c(document.querySelector('.beat-marker.on')), l = c(document.querySelector('.beat-label.on')); return Math.hypot(m[0] - l[0], m[1] - l[1]); });
    assert.ok(off < 3, `the number stays in the middle of its ball (${off.toFixed(1)} px off)`);
    assert.ok(await page.isHidden('#pendulumRow'), 'no pendulum option in the row view');
    const xs = await page.$$eval('.beat-marker', (m) => m.map((c) => +c.getAttribute('cx')));
    assert.ok(xs.every((x, i) => i === 0 || x > xs[i - 1]), 'left to right');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOTS, `metronome-row-${w}.png`) });
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('metronome.v1.settings')).beatView), 'row', 'the choice is saved');
    await page.click('#beatViewSeg [data-v="circle"]');
    assert.ok(await page.isVisible('#pendulumRow'), 'the pendulum option is back with the circle');
    await page.screenshot({ path: path.join(SHOTS, `metronome-circle-${w}.png`) });
    await done();
  }
});
t('switching tools stops the one you leave, and it stays stopped when you come back', async () => {
  const { page, done } = await open({ audio: 'a2-intune.wav', viewport: { width: 1280, height: 860 }, mobile: false, hash: '#metronome' });
  if (await page.isVisible('#gate')) await page.click('#gateBtn');
  await page.click('#playBtn'); await page.waitForTimeout(1500);
  assert.ok(await page.evaluate(() => metronome.engine.running), 'metronome playing');
  await page.click('[data-view-btn="tuner"]'); await page.waitForTimeout(300);
  const m = await page.evaluate(() => ({ running: metronome.engine.running, elapsed: metronome.engine.practiceElapsed(), beat: document.querySelector('#playBtn').classList.contains('playing') }));
  assert.deepEqual(m, { running: false, elapsed: 0, beat: false }, 'stopped and reset, not paused');
  await page.click('#micBtn'); await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(() => tuner.engine.state), 'listening');
  await page.click('[data-view-btn="metronome"]'); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => tuner.engine.state), 'idle', 'microphone off on the metronome');
  assert.ok(!(await page.evaluate(() => metronome.engine.running)), 'the metronome did not restart by itself');
  await page.click('[data-view-btn="tuner"]'); await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => tuner.engine.state), 'idle', 'the tuner did not restart by itself');
  assert.ok(!(await page.evaluate(() => metronome.engine.running)));
  await done();
});
t('language and notation: Spanish with German note names, then back to English', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false, init: () => localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false })) });
  assert.equal(await page.getAttribute('#micBtn', 'aria-label'), 'Start listening');
  await page.evaluate(() => MN.dialogs.open('prefs'));
  await page.selectOption('#langSelect', 'es');
  await page.waitForFunction(() => document.querySelector('#micBtn').getAttribute('aria-label') === 'Empezar a escuchar', null, { timeout: 5000 });
  assert.equal(await page.getAttribute('html', 'lang'), 'es');
  let strings = await page.$$eval('#strings .sl', (els) => els.map((e) => e.textContent));
  assert.deepEqual(strings, ['Mi2', 'La2', 'Re3', 'Sol3', 'Si3', 'Mi4'], 'solfège in Spanish');
  await page.click('#notationList [data-v="de"]');
  strings = await page.$$eval('#strings .sl', (els) => els.map((e) => e.textContent));
  assert.deepEqual(strings, ['E2', 'A2', 'D3', 'G3', 'H3', 'E4'], 'German letters, H for B');
  assert.match(await page.textContent('#termsExample'), /H \(Si\).*negra \(Viertelnote\)/);
  await page.waitForFunction(() => { const v = JSON.parse(localStorage.getItem('metronome.v1.settings') || '{}'); return v.lang === 'es' && v.notation === 'de'; }, null, { timeout: 3000 });
  await page.selectOption('#langSelect', 'en');
  await page.click('#notationList [data-v="auto"]');
  await page.waitForFunction(() => document.querySelector('#micBtn').getAttribute('aria-label') === 'Start listening', null, { timeout: 5000 });
  strings = await page.$$eval('#strings .sl', (els) => els.map((e) => e.textContent));
  assert.deepEqual(strings, ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']);
  await done();
});

t('settings: gear button, text size, Stand mode, high contrast and colorblind-safe colors, saved and restored', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false, init: () => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false, palette: 'blue' })); } } });
  assert.equal(await page.getAttribute('#prefsBtn', 'aria-label'), 'Settings');
  await page.click('#prefsBtn');
  await page.waitForSelector('#prefs-dlg.on');
  assert.equal(await page.textContent('#prefs-title'), 'Settings');
  /* text size: + twice = 120 %, − at the bottom of the range is disabled */
  await page.click('#fsPlus'); await page.click('#fsPlus');
  assert.equal(await page.textContent('#fsVal'), '120%');
  const fs = await page.evaluate(() => [getComputedStyle(document.documentElement).getPropertyValue('--fs-user').trim(), parseFloat(getComputedStyle(document.body).fontSize)]);
  assert.deepEqual(fs, ['1.2', 18], 'body text follows the text size');
  for (let i = 0; i < 4; i++) await page.click('#fsMinus');
  assert.equal(await page.textContent('#fsVal'), '80%');
  assert.ok(await page.$eval('#fsMinus', (b) => b.disabled), 'cannot go below 80%');
  await page.click('#fsPlus'); await page.click('#fsPlus');
  /* Stand mode: the size row only works while it is on */
  assert.ok(await page.$eval('#standSizeRow', (r) => r.classList.contains('off')));
  await page.click('#standSw');
  assert.ok(await page.evaluate(() => document.documentElement.hasAttribute('data-stand')));
  await page.click('#standPlus');
  assert.equal(await page.textContent('#standVal'), '150%');
  /* High contrast switches the palette and switching it off restores the previous one */
  await page.click('#contrastSw');
  assert.equal(await page.getAttribute('html', 'data-palette'), 'contrast');
  await page.click('#contrastSw');
  assert.equal(await page.getAttribute('html', 'data-palette'), 'blue');
  /* colorblind-safe: the tuner's in-tune colour becomes the safe blue */
  await page.click('#cvdSw');
  const ok = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--tune-ok').trim());
  assert.ok(['#56b4e9', '#0072b2'].includes(ok), 'safe in-tune colour: ' + ok);
  await page.waitForFunction(() => { const v = JSON.parse(localStorage.getItem('metronome.v1.settings') || '{}'); return v.textScale === 1 && v.stand === true && v.standScale === 1.5 && v.cvd === true; }, null, { timeout: 3000 });
  /* after a reload it is all there before the first paint */
  await page.reload({ waitUntil: 'networkidle' });
  const after = await page.evaluate(() => ({ stand: document.documentElement.hasAttribute('data-stand'), cvd: document.documentElement.hasAttribute('data-cvd'), standScale: getComputedStyle(document.documentElement).getPropertyValue('--stand').trim() }));
  assert.deepEqual(after, { stand: true, cvd: true, standScale: '1.5' });
  /* "Reset all settings" in the metronome keeps the accessibility choices */
  await page.evaluate(() => metronome.store.reset());
  assert.equal(await page.evaluate(() => metronome.store.get().stand), true);
  await page.screenshot({ path: path.join(SHOTS, 'stand-mode.png') });
  await done();
});

t('left-handed tuner: strings from high to low, settings on the left, arrow keys follow the picture', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false, init: () => localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false })) });
  await page.click('#leftySw');
  assert.ok(await page.evaluate(() => document.documentElement.hasAttribute('data-lefty')));
  const xs = await page.$$eval('#strings .string', (els) => els.map((e) => e.getBoundingClientRect().left));
  assert.ok(xs[0] > xs[xs.length - 1], 'the lowest string is drawn on the right');
  const side = await page.$eval('.tuner-side', (e) => e.getBoundingClientRect().left), face = await page.$eval('.tuner-face', (e) => e.getBoundingClientRect().left);
  assert.ok(side < face, 'settings card on the left');
  assert.equal(await page.$eval('#leftySw2', (b) => b.classList.contains('on')), true, 'the switch in Settings follows');
  await page.click('#strings .string >> nth=2');            // D3, manual
  await page.keyboard.press('ArrowRight');                   // to the right in the picture = a lower string
  assert.equal(await page.evaluate(() => tuner.store.get().stringIndex), 1);
  await page.click('#leftySw');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(() => tuner.store.get().stringIndex), 2);
  await done();
});

t('custom tuning: the create button starts from the instrument, strings move by semitones, the tuning is saved and used', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false, init: () => localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false })) });
  await page.click('#tuningBtn');
  await page.click('#instPicks >> text=Bass');
  assert.match(await page.textContent('#tuneCreate'), /Create a custom tuning.*Bass, 4-string standard/);
  await page.click('#tuneCreate');
  assert.equal(await page.inputValue('#edNotes'), 'E1 A1 D2 G2');
  assert.equal(await page.inputValue('#edInst'), 'bass');
  await page.click('[data-k="0-"]'); await page.click('[data-k="0-"]');   // E1 → D1
  await page.click('[data-k="3+"]');                                       // G2 → G♯2
  await page.click('#edAdd');                                              // + a fourth above: C♯3
  assert.equal(await page.inputValue('#edNotes'), 'D1 A1 D2 G♯2 C♯3');
  await page.click('#edRemove');
  await page.fill('#edName', 'Low D bass');
  await page.click('#edSave');
  await page.waitForFunction(() => document.querySelector('#tuningName').textContent === 'Low D bass');
  const strings = await page.$$eval('#strings .sl', (els) => els.map((e) => e.textContent));
  assert.deepEqual(strings, ['D1', 'A1', 'D2', 'G♯2']);
  assert.ok(await page.isVisible('#tuneCreate'), 'after saving, the dialog shows My tunings with the create button on top');
  await page.keyboard.press('Escape');
  /* in German notation the editor speaks German: H and Fis */
  await page.evaluate(() => metronome.store.set({ notation: 'de' }));
  await page.click('#tuningBtn');
  await page.click('#instPicks >> text=Guitar');
  await page.click('#tuneCreate');
  assert.equal(await page.inputValue('#edNotes'), 'E2 A2 D3 G3 H3 E4');
  await page.click('[data-k="3+"]');
  assert.equal(await page.inputValue('#edNotes'), 'E2 A2 D3 Gis3 H3 E4');
  await page.evaluate(() => metronome.store.set({ notation: 'auto' }));
  await done();
});

/* ---- the audio itself ----
   The real engine, voices, limiter and clipper rendered into an OfflineAudioContext: every
   sample the speakers would get. Clicks are found in the waveform (first sample over 2 % of
   the peak after 60 ms of quiet), with their peak level. `changes` are made between
   scheduling steps, as a player would make them while it runs. */
async function renderClicks(page, cfg, seconds, changes = []) {
  return page.evaluate(async ({ cfg, seconds, changes }) => {
    const SR = 48000;
    const store = new MN.Store();
    store.set(Object.assign({ countInBars: 0, room: 0, subdivision: 1, subPattern: [1], feel: 'straight', muted: false, masterVolume: 1,
      silent: { enabled: false, play: 1, silence: 1 }, poly: { enabled: false, against: 3 }, trainer: { enabled: false, start: 60, step: 2, every: 4, target: 100 },
      progressive: { enabled: false, stages: [] } }, cfg));
    const Real = window.AudioContext;
    window.AudioContext = function () { return new OfflineAudioContext(2, Math.ceil(SR * seconds), SR); };
    const e = new MN.Engine(store); e.startClock = e.stopClock = () => {};
    try { await e.start(); } finally { window.AudioContext = Real; }
    const t0 = e.cursorTime;
    let at = 0;
    for (const c of changes) { e.advance(at, t0 + c.at); at = t0 + c.at; if (c.meter) store.setMeter(c.meter); if (c.set) store.set(c.set); }
    e.advance(at, seconds - 0.3);
    const buf = await e.ctx.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), amp = (i) => Math.max(Math.abs(L[i]), Math.abs(R[i]));
    let peak = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, amp(i));
    const out = []; let last = -1e9;
    for (let i = 0; i < L.length; i++) {
      const a = amp(i);
      if (a > 0.02 * peak && i - last > 0.06 * SR) {
        let p = 0; for (let j = i; j < Math.min(L.length, i + 0.03 * SR); j++) p = Math.max(p, amp(j));
        /* spectral centre of the first 1024 samples (Hann window, 47 Hz bins up to 9 kHz): how high it sounds */
        let num = 0, den = 0;
        for (let k = 1; k < 192; k++) {
          let re = 0, im = 0;
          for (let j = 0; j < 1024 && i + j < L.length; j++) { const w = L[i + j] * (0.5 - 0.5 * Math.cos((2 * Math.PI * j) / 1023)), ph = (2 * Math.PI * k * j) / 1024; re += w * Math.cos(ph); im -= w * Math.sin(ph); }
          const m = Math.hypot(re, im); num += m * k * (SR / 1024); den += m;
        }
        out.push({ t: i / SR - t0, peak: p, hz: num / den });
      }
      if (a > 0.02 * peak) last = i;
    }
    return { clicks: out, clipped: peak >= 1 };
  }, { cfg, seconds, changes });
}
/* Clicks at least this loud are beats; quieter ones are subdivision pulses. */
const beatsOf = (clicks) => { const top = Math.max(...clicks.map((c) => c.peak)); return clicks.filter((c) => c.peak > 0.35 * top); };
const gaps = (xs) => xs.slice(1).map((x, i) => x.t - xs[i].t);
const near = (got, want, what, tol = 0.0005) => got.forEach((g, i) => assert.ok(Math.abs(g - want) < tol, `${what} ${i}: ${(g * 1000).toFixed(2)} ms, want ${(want * 1000).toFixed(2)} ms`));
/* The first beat of each bar: the strong accent, which is the highest-pitched beat. Live captures
   have no pitch, and there the loudest beats are taken. */
const downs = (clicks) => {
  const beats = beatsOf(clicks), k = beats[0].hz ? 'hz' : 'peak', top = Math.max(...beats.map((c) => c[k]));
  return beats.filter((c) => c[k] > (k === 'hz' ? 0.92 : 0.85) * top);
};

t('audio A–E: the rendered clicks have the musical intervals, counts and accents', async () => {
  const { page, done } = await open({ hash: '#metronome' });
  const cases = [
    ['A 4/4 ♩=60', { bpm: 60, tempoNote: 'q', sig: { num: 4, den: 4 }, grouping: [1, 1, 1, 1], accents: [3, 1, 2, 1] }, 9.5, { beat: 1, per: 4, bar: 4 }],
    ['B 6/8 ♩.=60', { bpm: 60, tempoNote: 'dq', sig: { num: 6, den: 8 }, grouping: [3, 3], accents: [3, 2], subdivision: 0, subPattern: [1, 1, 1] }, 5.5, { beat: 1, per: 2, bar: 2, all: 1 / 3 }],
    ['C 6/8 ♪=60 in six', { bpm: 60, tempoNote: 'e', sig: { num: 6, den: 8 }, grouping: [1, 1, 1, 1, 1, 1], accents: [3, 1, 1, 2, 1, 1] }, 13.5, { beat: 1, per: 6, bar: 6 }],
    ['D 12/8 ♩.=60', { bpm: 60, tempoNote: 'dq', sig: { num: 12, den: 8 }, grouping: [3, 3, 3, 3], accents: [3, 1, 2, 1], subdivision: 3, subPattern: [1, 1, 1] }, 9.5, { beat: 1, per: 4, bar: 4, all: 1 / 3 }],
    ['E 12/8 ♩=60', { bpm: 60, tempoNote: 'q', sig: { num: 12, den: 8 }, grouping: [3, 3, 3, 3], accents: [3, 1, 2, 1], subdivision: 0, subPattern: [1, 1, 1] }, 13.5, { beat: 1.5, per: 4, bar: 6, all: 0.5 }],
  ];
  for (const [name, cfg, secs, want] of cases) {
    const { clicks, clipped } = await renderClicks(page, cfg, secs);
    assert.ok(!clipped, name + ': no clipping');
    const beats = beatsOf(clicks), bars = downs(clicks);
    near(gaps(beats), want.beat, `${name} beat`);
    near(gaps(bars), want.bar, `${name} bar`);
    assert.ok(bars.length >= 2, `${name}: at least two bars`);
    for (let b = 0; b + 1 < bars.length; b++) assert.equal(beats.filter((x) => x.t >= bars[b].t - 1e-3 && x.t < bars[b + 1].t - 1e-3).length, want.per, `${name}: beats in bar ${b + 1}`);
    if (want.all) near(gaps(clicks), want.all, `${name} pulse`, 0.001);   // beat and pulse voices rise differently: ±1 ms at the threshold
    const lag = clicks[0].t;                                  // the limiter's look-ahead: the same for every click
    assert.ok(lag >= 0 && lag < 0.015, `${name}: output lag ${(lag * 1000).toFixed(1)} ms`);
  }
  /* accents are heard: in 4/4 the strong, medium and weak beats peak in that order, subdivisions below */
  const { clicks } = await renderClicks(page, { bpm: 120, tempoNote: 'q', sig: { num: 4, den: 4 }, grouping: [1, 1, 1, 1], accents: [3, 1, 2, 1], subdivision: 2, subPattern: [1, 1] }, 4.5);
  const bar = clicks.slice(8, 16).map((c) => c.peak);       // the second bar: beat, &, beat, &…
  assert.ok(bar[0] > bar[4] && bar[4] > bar[2] && Math.abs(bar[2] - bar[6]) < 0.02 && bar[2] > Math.max(bar[1], bar[3], bar[5], bar[7]), `levels ${bar.map((x) => x.toFixed(2))}`);
  /* and they rise in pitch: strong above medium above weak, with the default voice and with the
     warm accent / soft beat pair that earlier versions saved as the default */
  for (const voices of [{}, { soundAccent: 'warm-wood', soundBeat: 'soft-wood' }]) {
    const { clicks: c } = await renderClicks(page, Object.assign({ bpm: 120, tempoNote: 'q', sig: { num: 4, den: 4 }, grouping: [1, 1, 1, 1], accents: [3, 1, 2, 1] }, voices), 4.5);
    const [strong, weak, medium] = c.slice(4, 7).map((x) => x.hz);   // the second bar
    assert.ok(strong > medium * 1.1 && medium > weak * 1.05, `${voices.soundAccent || 'default'}: strong ${strong.toFixed(0)} Hz, medium ${medium.toFixed(0)} Hz, weak ${weak.toFixed(0)} Hz`);
  }
  await done();
});

t('audio F–G: meter and tempo-note changes while playing, heard in the output', async () => {
  const { page, done } = await open({ hash: '#metronome' });
  /* F: 4/4 ♩ = 60, switched to 6/8 in the second bar: ♩ stays 60, so the 6/8 bar lasts 3 s */
  let { clicks } = await renderClicks(page, { bpm: 60, tempoNote: 'q', sig: { num: 4, den: 4 }, grouping: [1, 1, 1, 1], accents: [3, 1, 2, 1] }, 15.5, [{ at: 4.5, meter: { num: 6, den: 8 } }]);
  const late = clicks.filter((c) => c.t > 7.5);
  near(gaps(late), 1.5, 'F dotted-quarter beat');
  near(gaps(downs(clicks).filter((c) => c.t > 7.5)), 3, 'F 6/8 bar');
  assert.ok(gaps(clicks).every((g) => g > 0.99), 'F: no squeezed or doubled click at the change');
  assert.equal(await page.evaluate(() => metronome.store.get().tempoNote), 'q');
  /* G: 4/4 ♩ = 60, tempo note changed to ♩. at 2.5 s: BPM 60 counts dotted quarters, ♩ = 2/3 s */
  ({ clicks } = await renderClicks(page, { bpm: 60, tempoNote: 'q', sig: { num: 4, den: 4 }, grouping: [1, 1, 1, 1], accents: [3, 1, 2, 1] }, 10.5, [{ at: 2.5, set: { tempoNote: 'dq' } }]));
  near(gaps(clicks.slice(0, 3)), 1, 'G before');
  near(gaps(clicks.slice(3)), 2 / 3, 'G after');
  near(gaps(downs(clicks).slice(1)), 8 / 3, 'G bar');
  await done();
});

t('audio live: set up 6/8 with the buttons, accept ♩., play — the speakers get ♩. = 120 with eighth pulses', async () => {
  const { page, done } = await open({ viewport: { width: 1280, height: 860 }, mobile: false, hash: '#metronome',
    init: () => { localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false, mode: 'advanced', bpm: 120, tempoNote: 'q', sig: { num: 4, den: 4 } })); localStorage.setItem('metronome.v1.audioOk', '1'); } });
  await page.click('#sigPicks [data-num="6"][data-den="8"]');
  assert.equal(await page.getAttribute('#beatUnit', 'data-note'), 'q', 'the tempo note did not change by itself');
  assert.equal(await page.textContent('#timingLine'), 'Beat 0.75 s · bar 1.5 s');
  /* notes are drawn, never written with music-font characters (U+1D100–1D1FF), which many computers show as boxes */
  const typed = await page.evaluate(() => [...document.querySelectorAll('#view-metronome *')].map((e) => [e.textContent, e.getAttribute('aria-label') || ''].join(' ')).join(' ').match(/[\u{1D100}-\u{1D1FF}]/u));
  assert.equal(typed, null, 'music-font characters on the page');
  await page.click('#suggestUse');                            // the suggested ♩.
  assert.equal(await page.getAttribute('#beatUnit', 'data-note'), 'dq');
  assert.equal(await page.$$eval('#beatUnit svg.nv-ico path', (p) => p.length), 1, 'the note is drawn, not typed');
  assert.equal(await page.textContent('#bpmNum'), '120');
  assert.equal(await page.textContent('#timingLine'), 'Beat 0.5 s · bar 1 s');
  await page.click('#subPicker [data-n="0"]');                // the meter's own pulses: eighths
  /* tap the output after the limiter and clipper with an AudioWorklet: it runs on the audio
     thread and knows the exact sample frame of every block it receives */
  await page.evaluate(async () => {
    const e = metronome.engine; await e.init();
    await e.ctx.audioWorklet.addModule('tests/tap-worklet.js');
    const tap = new AudioWorkletNode(e.ctx, 'tap'), sink = e.ctx.createGain(); sink.gain.value = 0;
    window.__cap = []; tap.port.onmessage = (m) => window.__cap.push(m.data);
    e.safety.connect(tap).connect(sink).connect(e.ctx.destination);
  });
  await page.click('#playBtn');
  await page.waitForTimeout(4200);
  await page.click('#playBtn');
  await page.waitForTimeout(200);
  const clicks = await page.evaluate(() => {
    const sr = metronome.engine.ctx.sampleRate, cap = window.__cap.sort((a, b) => a[0] - b[0]);
    const f0 = cap[0][0], n = cap[cap.length - 1][0] + 128 - f0, d = new Float32Array(n);
    for (const [f, x] of cap) d.set(x, f - f0);
    let peak = 0; for (const x of d) peak = Math.max(peak, Math.abs(x));
    const out = []; let last = -1e9;
    for (let i = 0; i < n; i++) {
      const a = Math.abs(d[i]);
      if (a > 0.02 * peak && i - last > 0.06 * sr) { let p = 0; for (let j = i; j < Math.min(n, i + 0.03 * sr); j++) p = Math.max(p, Math.abs(d[j])); out.push({ t: (f0 + i) / sr, peak: p }); }
      if (a > 0.02 * peak) last = i;
    }
    return out;
  });
  const beats = beatsOf(clicks);
  assert.ok(beats.length >= 6, `${beats.length} beats heard`);
  near(gaps(beats), 0.5, 'live beat', 0.001);
  near(gaps(clicks), 1 / 6, 'live eighth', 0.001);
  near(gaps(downs(clicks)), 1, 'live bar', 0.001);
  await done();
});

t('floating metronome: docked in the page when the big one is out of view, and popped out over other tabs', async () => {
  const { page, browser, done } = await open({ viewport: { width: 1000, height: 760 }, mobile: false, hash: '#metronome', init: () => { localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false, mode: 'advanced', sig: { num: 3, den: 4, compound: true }, accents: [3, 1, 1] })); localStorage.setItem('metronome.v1.audioOk', '1'); } });
  const ctx = page.context();
  const popped = ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null);
  await page.click('#floatSw');
  const pip = await popped;
  const pipProblems = [];
  assert.ok(pip, 'a picture-in-picture window opened');
  pip.on('console', (m) => { if (m.type() === 'error') pipProblems.push(m.text()); });
  assert.equal(await pip.textContent('.mini-sig'), '3/4');
  assert.equal(await pip.$$eval('.mini-dot', (d) => d.length), 3);
  await pip.click('.mini-play');
  await page.waitForFunction(() => metronome.engine.running);
  await pip.waitForFunction(() => document.querySelector('.mini-dot.on'), null, { timeout: 3000 });
  await pip.click('.mini-round >> nth=1');
  assert.equal(await page.evaluate(() => metronome.store.get().bpm), 101);
  await pip.click('.mini-stop');
  assert.equal(await page.evaluate(() => metronome.engine.running), false);
  await pip.close();
  await page.waitForFunction(() => !MN.mini.api.isOpen);
  await page.evaluate(() => scrollTo(0, 0));   // clicking the switch scrolled the quick settings into view
  /* in the page: the dock shows only while the big metronome is out of view */
  await page.waitForFunction(() => document.querySelector('.mini-dock').hidden, null, { timeout: 3000 }).catch(() => assert.fail('hidden while the big metronome is in view'));
  await page.evaluate(() => document.querySelector('#tabs').scrollIntoView());
  await page.waitForFunction(() => !document.querySelector('.mini-dock').hidden, null, { timeout: 3000 });
  await page.click('.mini-dock .mini-play');
  await page.waitForFunction(() => metronome.engine.running);
  await page.waitForFunction(() => document.querySelector('.mini-dock .mini-dot.on'), null, { timeout: 3000 });
  await page.screenshot({ path: path.join(SHOTS, 'floating-dock.png') });
  await page.click('.mini-dock .mini-stop');
  /* × turns the setting off */
  await page.click('.mini-dock [data-label="Turn off the floating metronome"]');
  assert.equal(await page.evaluate(() => metronome.store.get().floating), false);
  assert.ok(await page.$eval('.mini-dock', (d) => d.hidden));
  assert.deepEqual(pipProblems, []);
  await done();
});

t('accessibility extremes: 160% text and Stand mode at 200% fit from 320 px to desktop', async () => {
  for (const [name, w, h, mobile] of [['phone-320', 320, 640, true], ['phone-390', 390, 844, true], ['tablet-768', 768, 1024, true], ['desktop-1440', 1440, 900, false]]) {
    const { page, done } = await open({ viewport: { width: w, height: h }, mobile, init: () => localStorage.setItem('metronome.v1.settings', JSON.stringify({ lang: 'en', help: false, textScale: 1.6, stand: true, standScale: 2, leftHanded: true, mode: 'advanced' })) });
    for (const view of ['tuner', 'metronome']) {
      await page.evaluate((v) => MN.views.show(v), view);
      await page.waitForTimeout(150);
      const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth }));
      assert.ok(o.sw <= o.w, `${name} ${view}: page is ${o.sw}px wide in a ${o.w}px window`);
    }
    await page.evaluate(() => MN.dialogs.open('prefs'));
    await page.waitForTimeout(250);
    const d = await page.$eval('#prefs-dlg .dlg-box', (b) => ({ sw: b.scrollWidth, cw: b.clientWidth }));
    assert.ok(d.sw <= d.cw + 1, `${name}: Settings dialog overflows (${d.sw} > ${d.cw})`);
    const previewGap = await page.evaluate(() => {
      const row = document.querySelector('#cvdSw').closest('.set-row');
      const preview = document.querySelector('.cvd-preview');
      return preview.getBoundingClientRect().top - row.getBoundingClientRect().bottom;
    });
    assert.ok(previewGap >= 4, `${name}: Colorblind-safe preview overlaps the setting row (${previewGap}px gap)`);
    if (name === 'phone-390') await page.screenshot({ path: path.join(SHOTS, 'settings-160.png') });
    await done();
  }
});

t('layouts from 320 px phones to desktop: no horizontal overflow, controls reachable', async () => {
  for (const [name, w, h, mobile] of [['phone-320', 320, 640, true], ['phone-390', 390, 844, true], ['phone-landscape', 844, 390, true], ['tablet-768', 768, 1024, true], ['tablet-1024', 1024, 768, true], ['desktop-1440', 1440, 900, false]]) {
    for (const mode of ['simple', 'advanced']) {
      const { page, done } = await open({ viewport: { width: w, height: h }, mobile });
      await page.evaluate((m) => metronome.store.set({ mode: m, help: false }), mode);
      for (const view of ['tuner', 'metronome']) {
        await page.evaluate((v) => MN.views.show(v), view);
        await page.waitForTimeout(150);
        const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth }));
        assert.ok(o.sw <= o.w, `${name} ${mode} ${view}: page is ${o.sw}px wide in a ${o.w}px window`);
      }
      await page.evaluate(() => MN.views.show('tuner'));
      const box = await page.$eval('#micBtn', (b) => { const r = b.getBoundingClientRect(); return { bottom: r.bottom }; });
      const bar = await page.evaluate(() => { const v = document.querySelector('#viewNav'); return getComputedStyle(v).position === 'fixed' ? v.getBoundingClientRect().top : innerHeight; });
      if (mode === 'simple' && h >= 640) assert.ok(box.bottom <= bar, `${name}: Start button hidden behind the bottom bar or below the fold (${box.bottom} > ${bar})`);
      if (mode === 'simple') await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
      await done();
    }
  }
});

server.listen(0, '127.0.0.1', async () => {
  ORIGIN = `http://127.0.0.1:${server.address().port}`;
  let n = 0, failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); n++; console.log('ok —', name); }
    catch (e) { failed++; console.error('FAIL —', name, '\n   ', e.message.split('\n').slice(0, 6).join('\n    ')); }
  }
  server.close();
  fs.rmSync(FIX, { recursive: true, force: true });
  if (misses.length) { console.error('missing files:', [...new Set(misses)]); failed++; }
  console.log(`\n${n} browser tests passed${failed ? `, ${failed} failed` : ''} (screenshots in tests/screenshots/)`);
  process.exit(failed ? 1 : 0);
});
