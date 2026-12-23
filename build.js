/* Optional: `node build.js` bundles the app CSS/JS into dist/index.html.
   Locale files stay on demand in dist/js/locales; use --all-locales for one fully
   self-contained HTML file. The real site is deployed as plain static files. */
const fs = require('fs'), path = require('path');
const css = fs.readFileSync('css/styles.css', 'utf8');
let html = fs.readFileSync('index.html', 'utf8');
html = html.split('\n').filter((l) => !l.includes('data-standalone-only')).join('\n');
html = html.replace('<link rel="stylesheet" href="css/styles.css">', () => '<style>\n' + css + '\n</style>');

const allLocales = process.argv.includes('--all-locales');
if (allLocales) {
  const locales = fs.readdirSync('js/locales').filter((f) => f !== 'en.js').sort();
  html = html.replace(/<script\s+(?:defer\s+)?src="js\/core\/i18n\.js"><\/script>\n/, (m) =>
    m + locales.map((f) => `<script defer src="js/locales/${f}"></script>\n`).join(''));
}

/* Inline external scripts in their original order. Inline scripts cannot be deferred,
   but the bundle has no network requests for them and the dependency order is unchanged. */
html = html.replace(/<script\s+(?:defer\s+)?src="(js\/[\w/-]+\.js)"><\/script>\n/g, (m, file) =>
  '<script>\n' + fs.readFileSync(file, 'utf8') + '\n</script>\n');

fs.mkdirSync('dist', { recursive: true });
if (!allLocales) {
  /* i18n.js uses a relative js/locales/ URL when it is inlined. Keep those files next
     to the bundle so non-English previews still load their language on demand. */
  fs.mkdirSync('dist/js/locales', { recursive: true });
  for (const f of fs.readdirSync('js/locales')) fs.copyFileSync(path.join('js/locales', f), path.join('dist/js/locales', f));
}
fs.writeFileSync('dist/index.html', html);
console.log(`dist/index.html written ${(html.length / 1024).toFixed(0)} kB (${allLocales ? 'all locales inline' : 'locales on demand'})`);
