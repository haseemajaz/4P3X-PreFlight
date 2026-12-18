// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
// Cache only versioned, public app-shell assets; never cache imported inventory or reports.
const scope = new URL(self.registration.scope);
const prefix = 'repocleaner-shell-' + scope.pathname + '-';
const cacheName = prefix + 'v4.3.0-cli';
const paths = [
  './workbench.mjs',
  './release.mjs',
  './archive.mjs',
  './direct.mjs',
  './read.mjs',
  './',
  './index.html',
  './app.mjs',
  './core.mjs',
  './style.css',
  './pwa.mjs',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './policy.mjs',
];
const assets = new Set(paths.map((p) => new URL(p, scope).href));
self.addEventListener('install', (event) =>
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll([...assets]))),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !assets.has(req.url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(req.url)) || fetch(req);
    })(),
  );
});
