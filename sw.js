// Works offline after the first visit. Fetches fresh files first, falls back to the saved copy.
const C = 'sky-v4', F = ["./","app.js","render.js","astronomy.browser.min.js","sky-data.js","jost-latin-wght-normal.woff2","roboto-latin-wght-normal.woff2", 'manifest.webmanifest', 'icon-192.png', ...['moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'ring', 'milky', 'land', 'metal'].map(n => `tex/${n}.webp`)];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('sky-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  if (/\.(webp|woff2)$/.test(new URL(e.request.url).pathname)) return e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))); // pictures and fonts never change within a version
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./')))); });
