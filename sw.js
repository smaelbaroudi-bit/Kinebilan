// KinéBilan service worker — cache-first precache + stale-while-revalidate for other same-origin GETs.
// Bump CACHE_VERSION on each release to refresh clients.
const CACHE_VERSION = 'v1';
const CACHE_NAME = `kinebilan-${CACHE_VERSION}`;

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './css/app.css',
  './css/form.css',
  './css/widgets.css',
  './js/app.js',
  './js/utils.js',
  './js/db.js',
  './js/backup.js',
  './js/crypto.js',
  './js/ui/screens/common.js',
  './js/ui/screens/patients.js',
  './js/ui/screens/patient.js',
  './js/ui/screens/patient-form.js',
  './js/ui/screens/settings.js',
  './js/ui/screens/pdf.js',
  './js/schema/index.js',
  './js/schema/indicators.js',
  './js/ui/form-renderer.js',
  './js/ui/bilan-editor.js',
  './js/ui/bodychart.js',
  './js/ui/signature.js',
  './js/pdf/generate.js',
  './vendor/pdfmake/pdfmake.min.js',
  './vendor/pdfmake/vfs_fonts.js',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Individual adds: a missing file must not abort the install
    await Promise.all(PRECACHE.map(url =>
      cache.add(new Request(url, { cache: 'reload' })).catch(err => console.warn('[sw] précache ignoré :', url, err))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('kinebilan-') && k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigations to the app shell only (a navigation to another file, e.g. a PDF, must not replace index.html)
  if (req.mode === 'navigate') {
    const scopePath = new URL(self.registration.scope).pathname;
    if (url.pathname !== scopePath && url.pathname !== scopePath + 'index.html') return;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = (await cache.match('./index.html')) || (await cache.match('./'));
      const network = fetch(req).then(res => {
        if (res.ok && res.type === 'basic') cache.put('./index.html', res.clone());
        return res;
      }).catch(() => null);
      if (cached) { event.waitUntil(network); return cached; }
      return (await network) || new Response('Hors ligne', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    })());
    return;
  }

  // Assets: cached copy first, refreshed in background (stale-while-revalidate)
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req).then(res => {
      if (res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { event.waitUntil(network); return cached; }
    return (await network) || Response.error();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});
