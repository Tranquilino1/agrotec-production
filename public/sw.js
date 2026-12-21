/* Agrotec v4 natural — offline real: shell + guía + calculadora (van en '/'),
   fotos v4 y descargas HTML. API nunca se cachea. */
const CACHE_NAME = 'agrotec-cache-v4';
const SHELL = [
  '/', '/offline.html', '/descargar.html', '/ios.html', '/manifest.json',
  '/favicon.svg', '/icons/app-icon-3d.png', '/qr-android.svg', '/qr-ios.svg',
  '/sample-cacao.jpg', '/v4/manos-hoja.jpg', '/v4/cacao-bosque.jpg',
  '/v4/parcela-lluvia.jpg', '/v4/hoja-macro.jpg',
];
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) =>
    Promise.allSettled(SHELL.map((u) => cache.add(u)))));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/descargas/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request)
      .then((res) => { const clone = res.clone(); caches.open(CACHE_NAME).then((c) => c.put('/', clone)); return res; })
      .catch(async () => (await caches.match('/')) || caches.match('/offline.html')));
    return;
  }
  event.respondWith(caches.match(request).then((cached) => {
    const networked = fetch(request).then((res) => {
      if (res && res.status === 200) { const clone = res.clone(); caches.open(CACHE_NAME).then((c) => c.put(request, clone)); }
      return res;
    }).catch(() => cached);
    return cached || networked;
  }));
});
