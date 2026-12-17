'use strict';
// Cache only this game's hall shell, never sibling game releases or large trailers.
const CACHE = 'personal-hub-shell-v1';
const SHELL = [
  './', './index.html', './play.html', './manifest.webmanifest',
  './css/style.css', './css/app.css', './css/play.css',
  './js/home.js', './js/app.js', './js/play.js',
  './assets/favicon.svg', './assets/icons/icon-192.png',
  './assets/icons/icon-512.png', './assets/icons/apple-touch-icon.png',
  './assets/images/宣传片封面.jpg', './assets/images/ChatGPT 图像 2026年12月16日 23_36_36.jpg',
  './assets/images/screenshots/rivaltide-match.jpg', './assets/images/screenshots/rivaltide-lineup.jpg',
  './assets/images/screenshots/tidebound-world.jpg', './assets/images/screenshots/tidebound-boss.jpg',
];
const urls = new Set(SHELL.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...urls])));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('personal-hub-shell-') && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // Strip search only for known shell files; game=... stays in the browser URL.
  url.search = '';
  url.hash = '';
  if (!urls.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE).catch(() => null);
    try {
      const response = await fetch(event.request);
      if (response.ok && cache) await cache.put(url.href, response.clone()).catch(() => {});
      return response;
    } catch {
      const saved = cache ? await cache.match(url.href).catch(() => null) : null;
      if (saved) return saved;
      return Response.error();
    }
  })());
});
