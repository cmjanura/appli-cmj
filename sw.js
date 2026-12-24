/* Réseau d'abord, copie de secours ensuite : l'appli s'ouvre même sans réseau, et une mise à jour arrive au prochain lancement. */
const CACHE = 'cmj-v1.2';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' })
    .then((res) => { const copie = res.clone(); caches.open(CACHE).then((c) => c.put(req, copie)); return res; })
    .catch(() => caches.match(req, { ignoreSearch: false }).then((r) => r || caches.match('index.html'))));
});
