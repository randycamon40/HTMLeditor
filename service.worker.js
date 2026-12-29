const CACHE_NAME = 'htmleditor-v19.0.0';
const PREVIEW_CACHE = 'hp-preview';
// Path relatif, supaya jalan di GitHub Pages (username.github.io/nama-repo/)
const CACHE_ASSETS = [
  './css/style.css', './js/init.js', './js/init-2.js', './js/github.js', './js/app.js', './js/studio.js', './js/project-git.js', './js/batch.js', './js/init-3.js', './js/ai-provider.js', './js/layout.js', './js/ai-tools.js', './js/ai-chat.js', './js/secret-guard.js',
  './', './index.html', './manifest.json', './assets/icons/icon-192.png', './assets/icons/icon-512.png',
  './js/vendor/jszip.min.js', './js/vendor/mammoth.browser.min.js', './js/vendor/xlsx.full.min.js', './js/vendor/pdf.min.js', './js/vendor/pdf.worker.min.js'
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
    event.respondWith(preview(url));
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

const TYPES = {
  html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
  json: 'application/json', txt: 'text/plain', md: 'text/plain', svg: 'image/svg+xml', wasm: 'application/wasm',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', ico: 'image/x-icon',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', mp3: 'audio/mpeg', mp4: 'video/mp4'
};

async function preview(url) {
  const key = url.origin + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '');
  const cached = await (await caches.open(PREVIEW_CACHE)).match(key);
  if (cached) return cached;

  // Salinan preview hilang: baca langsung dari project yang sedang dibuka
  const path = decodeURIComponent(key.split('/__preview/')[1]);
  const project = await activeProject().catch(() => null);
  const file = project && project.files[path];
  if (file) {
    const type = TYPES[path.split('.').pop().toLowerCase()] || 'application/octet-stream';
    return new Response(file.d, { headers: { 'Content-Type': type + ';charset=utf-8', 'X-HP': '1' } });
  }
  return missing(path, project);
}

function activeProject() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('hp_repo_db');
    // jangan pernah membuat database kosong dari service worker
    open.onupgradeneeded = () => open.transaction.abort();
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const store = db.transaction('p').objectStore('p');
      const last = store.get('last');
      last.onerror = () => { db.close(); reject(last.error); };
      last.onsuccess = () => {
        if (!last.result) { db.close(); return resolve(null); }
        const get = store.get('p:' + last.result);
        get.onsuccess = () => { db.close(); resolve(get.result ? get.result.P : null); };
        get.onerror = () => { db.close(); reject(get.error); };
      };
    };
  });
}

function missing(path, project) {
  const safe = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let body = '<h3>404: ' + safe(path) + ' tidak ditemukan</h3>';
  if (!project) {
    body += '<p>Tab ini tidak melihat project yang sedang dibuka. Buka project di aplikasi, lalu tekan RUN lagi dari browser yang sama.</p>';
  } else {
    const names = Object.keys(project.files);
    const pages = names.filter((n) => /\.html?$/i.test(n));
    body += '<p>Project <b>' + safe(project.repo) + '</b> (' + names.length + ' file) tidak punya file itu.</p>';
    body += pages.length
      ? '<p>Halaman yang ada:</p><ul>' + pages.map((n) => {
          const up = '../'.repeat(path.split('/').length - 1);
          return '<li><a href="' + safe(up + n.split('/').map(encodeURIComponent).join('/')) + '">' + safe(n) + '</a></li>';
        }).join('') + '</ul>'
      : '<p>Tidak ada file HTML di project ini.</p>';
  }
  return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:16px/1.5 sans-serif;padding:16px;overflow-wrap:anywhere">' + body, {
    status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}
