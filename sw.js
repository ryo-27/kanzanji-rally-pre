// Cache only explicitly listed static assets. Never cache account gates or navigation HTML.
const CACHE = 'kanzanji-static-v2';
const BASE = new URL('./', self.location.href);
const PRECACHE = ['offline.html', 'assets/icon-192.png', 'assets/icon-512.png'];
const STATIC = new Set([
  'app.js', 'pwa.js', 'style.css', 'manifest.webmanifest', 'offline.html',
  'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png',
  'assets/lakeside-illustration.svg', 'assets/app-icon.svg',
  'assets/landscape.jpg', 'assets/temple.jpg', 'assets/cafe.jpg', 'assets/town.jpg'
].map(path => new URL(path, BASE).href));
async function cacheable(response, url) {
  if (!response || !response.ok || response.redirected) return false;
  const type = response.headers.get('content-type') || '';
  if (url.endsWith('/offline.html')) return type.includes('text/html') && (await response.clone().text()).includes('data-rally-offline="true"');
  if (url.endsWith('.js')) return /javascript/.test(type);
  if (url.endsWith('.css')) return type.includes('text/css');
  if (url.endsWith('.webmanifest')) return /json|manifest/.test(type);
  return type.startsWith('image/');
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async path => {
      const url = new URL(path, BASE).href;
      try { const response = await fetch(url, {cache:'reload'}); if (await cacheable(response, url)) await cache.put(url, response); } catch { /* Online-only installation still works. */ }
    }));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('kanzanji-static-') && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== BASE.origin) return;
  if (request.mode === 'navigate') {
    // Always let the server check current access. Offline fallback contains no private content.
    event.respondWith(fetch(request).catch(async () => {
      const fallback = await caches.match(new URL('offline.html', BASE).href);
      return fallback || new Response('オフラインです。接続後に再度開いてください。', {status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }));
    return;
  }
  if (!STATIC.has(url.href)) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (await cacheable(response, url.href)) {
        const cache = await caches.open(CACHE);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      return (await caches.match(request)) || Response.error();
    }
  })());
});
