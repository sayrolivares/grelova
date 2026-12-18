/* Optional: `node build.js` bundles everything into dist/index.html, one self-contained file.
   Used for previews; the real site is deployed as plain static files. */
const fs = require('fs');
const css = fs.readFileSync('css/styles.css', 'utf8');
let html = fs.readFileSync('index.html', 'utf8');
html = html.split('\n').filter((l) => !l.includes('data-standalone-only')).join('\n');
html = html.replace('<link rel="stylesheet" href="css/styles.css">', () => '<style>\n' + css + '\n</style>');
/* the language files load on demand on the real site; the one-file preview carries them all */
const locales = fs.readdirSync('js/locales').filter((f) => f !== 'en.js').sort();
html = html.replace('<script src="js/core/i18n.js"></script>\n', (m) => m + locales.map((f) => `<script src="js/locales/${f}"></script>\n`).join(''));
html = html.replace(/<script src="(js\/[\w/-]+\.js)"><\/script>\n/g, (m, file) => '<script>\n' + fs.readFileSync(file, 'utf8') + '\n</script>\n');
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
console.log('dist/index.html written', (html.length / 1024).toFixed(0) + ' kB');
