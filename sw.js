const APP_VERSION = '1.0.1';
const CACHE_NAME = `pvz-ikyas-${APP_VERSION}`;
const APP_SHELL = ['./', './index.html', './manifest.webmanifest', './version.json', './icon.svg'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    for (const path of APP_SHELL) {
      try {
        const response = await fetch(path, {cache:'reload'});
        if (response.ok) await cache.put(path, response);
      } catch (_) { /* lanjut; aset lain tetap bisa di-cache saat online */ }
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('pvz-ikyas-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put('./index.html', fresh.clone());
        }
        return fresh;
      } catch (_) {
        return (await caches.match(request)) || (await caches.match('./index.html')) || Response.error();
      }
    })());
    return;
  }
  // Simpan aset same-origin dan CDN (mis. Tailwind/font) agar peluang offline lebih baik.
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const fetchAndStore = fetch(request).then(async response => {
      if (response && (response.ok || response.type === 'opaque')) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    });
    try { return await fetchAndStore; } catch (_) { return Response.error(); }
  })());
});
