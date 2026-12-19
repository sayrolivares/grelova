/* core/version.js — single source of truth for the app's identity. */
(function (root) {
  const MN = (root.MN = root.MN || {});
  MN.APP = Object.freeze({
    name: 'Grelova',
    version: '3.1.0',
    released: 'December 2026',
    links: Object.freeze({ x: 'https://x.com/segfaultetude' }),
  });
})(typeof window !== 'undefined' ? window : globalThis);
