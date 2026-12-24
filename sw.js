// Keeps a copy of the app, so that it works without a connection after the first visit. It never sees your photos.
const KEEP = 'logpassport-1', FILES = ['./', 'collect.html', 'style.css', 'app.js', 'collect.js', 'files.js', 'ring.js', 'worker.js', 'points.js', 'match.js', 'icon.svg', 'app.webmanifest'];
addEventListener('install', (e) => e.waitUntil(caches.open(KEEP).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('logpassport-') && k !== KEEP).map((k) => caches.delete(k)))).then(() => clients.claim())));
// The newest version when there is a connection, the kept copy when there is not.
addEventListener('fetch', (e) => { if (e.request.method !== 'GET' || !e.request.url.startsWith(registration.scope)) return; e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(KEEP).then((c) => c.put(e.request, copy))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? Response.error()))); });
