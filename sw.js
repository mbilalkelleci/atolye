/* Servis çalışanı: önce ağdan en yeni sürümü al, internet yoksa kayıtlı kopyayı aç.
   CACHE adı yayinla.ps1 tarafından her yayında otomatik değiştirilir. */
const CACHE = 'atolye-2026.12.29-0645';
const CORE = [
  './', './index.html', './manifest.webmanifest', './version.json',
  './assets/style.css',
  './assets/js/core/geom.js', './assets/js/core/parsers.js', './assets/js/core/parts2d.js',
  './assets/js/core/panels3d.js', './assets/js/core/font.js', './assets/js/core/nesting.js',
  './assets/js/core/export.js', './assets/js/core/samples.js', './assets/js/core/iso.js', './assets/js/core/render3d.js', './assets/js/core/tarif.js', './assets/js/core/claude.js',
  './assets/js/tools/lazer.js', './assets/js/tools/sketchup.js', './assets/js/tools/autocad.js', './assets/js/tools/model.js', './assets/js/tools/olcek.js', './assets/js/tools/planlayici.js',
  './assets/js/tools/pafta.js', './assets/js/tools/maliyet.js', './assets/js/tools/kilavuz.js', './assets/js/app.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './assets/fonts/archivo-latin.woff2', './assets/fonts/archivo-latin-ext.woff2',
  './assets/fonts/plexmono-400-latin.woff2', './assets/fonts/plexmono-400-latin-ext.woff2',
  './assets/fonts/plexmono-500-latin.woff2', './assets/fonts/plexmono-500-latin-ext.woff2',
  './assets/fonts/plexmono-600-latin.woff2', './assets/fonts/plexmono-600-latin-ext.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(CORE.map(u => fetch(u, { cache: 'reload' }).then(r => r.ok && c.put(u, r)).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true }) ||
      (req.mode === 'navigate' ? await cache.match('./index.html') || await cache.match('./') : undefined);
    const network = fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    });
    if (!cached) return network;
    // ağ yavaşsa 4 sn sonra kayıtlı kopyaya düş (ağ isteği arkada önbelleği yine günceller)
    const timeout = new Promise(r => setTimeout(() => r(cached), 4000));
    return Promise.race([network.catch(() => cached), timeout]);
  })());
});
