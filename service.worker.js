const CACHE_NAME = 'htmleditor-v17.0.1';
const PREVIEW_CACHE = 'hp-preview';
// Path relatif, supaya jalan di GitHub Pages (username.github.io/nama-repo/)
const CACHE_ASSETS = [
  './', './index.html', './manifest.json', './icon-192.png', './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // satu per satu: file yang tidak ada tidak menggagalkan instalasi
      .then((cache) => Promise.all(CACHE_ASSETS.map((a) => cache.add(a).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names
        .filter((n) => n.startsWith('htmleditor-') && n !== CACHE_NAME)
        .map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // GitHub API, CDN, dan request non-GET tidak disentuh (tidak di-cache)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  // Server virtual untuk preview project
  if (url.pathname.includes('/__preview/')) {
    const key = url.origin + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '');
    event.respondWith(
      caches.open(PREVIEW_CACHE)
        .then((c) => c.match(key))
        .then((r) => r || new Response('404: file tidak ada di project: ' + url.pathname.split('/__preview/')[1], {
          status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        }))
    );
    return;
  }

  // File aplikasi: network-first, cache dipakai saat offline
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((c) => c.put(req, copy)));
        }
        return res;
      })
      .catch(() => caches.open(CACHE_NAME).then((c) =>
        c.match(req).then((r) => r || (req.mode === 'navigate' ? c.match('./index.html') : Response.error()))
      ))
  );
});
