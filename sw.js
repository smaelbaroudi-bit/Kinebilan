// KinéBilan service worker — cache-first precache + stale-while-revalidate for other same-origin GETs.
// CACHE_VERSION = hash of the precached files, written by `node tools/gen-precache.mjs` (run before each release).
// Update flow (OPT-2): a new worker installs then WAITS; the page shows « Nouvelle version disponible — Recharger »
// and sends 'SKIP_WAITING' when the user accepts, so one page never mixes modules of two versions.
const CACHE_VERSION = '47a56bbb';
const CACHE_NAME = `kinebilan-${CACHE_VERSION}`;

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './css/adaptive.css',
  './css/app.css',
  './css/form.css',
  './css/programme.css',
  './css/widgets.css',
  './js/app.js',
  './js/automation/alerts.js',
  './js/automation/synthesis.js',
  './js/backup.js',
  './js/crypto.js',
  './js/db.js',
  './js/exercises/format.js',
  './js/exercises/library/membre_inferieur.js',
  './js/exercises/library/membre_superieur.js',
  './js/exercises/library/rachis.js',
  './js/exercises/library/respi_pelvi_general.js',
  './js/exercises/library/specialites.js',
  './js/exercises/library.js',
  './js/exercises/suggest.js',
  './js/pdf/build.js',
  './js/pdf/fiche-papier-pdf.js',
  './js/pdf/fiche-papier.js',
  './js/pdf/format.js',
  './js/pdf/generate.js',
  './js/pdf/images.js',
  './js/pdf/loader.js',
  './js/pdf/programme-build.js',
  './js/pdf/programme-pdf.js',
  './js/pdf/synthese.js',
  './js/schema/adaptive.js',
  './js/schema/common.js',
  './js/schema/helpers.js',
  './js/schema/index.js',
  './js/schema/indicators.js',
  './js/schema/modules/atm.js',
  './js/schema/modules/cheville_pied.js',
  './js/schema/modules/coude_poignet_main.js',
  './js/schema/modules/epaule.js',
  './js/schema/modules/genou.js',
  './js/schema/modules/geriatrie.js',
  './js/schema/modules/hanche.js',
  './js/schema/modules/neuro.js',
  './js/schema/modules/perineologie.js',
  './js/schema/modules/rachis_cervical.js',
  './js/schema/modules/rachis_dorsal.js',
  './js/schema/modules/rachis_lombaire.js',
  './js/schema/modules/respiratoire.js',
  './js/schema/profiles/autres.js',
  './js/schema/profiles/index.js',
  './js/schema/profiles/membre-inf.js',
  './js/schema/profiles/membre-sup.js',
  './js/schema/profiles/rachis.js',
  './js/schema/scales.js',
  './js/ui/bilan-adaptive.js',
  './js/ui/bilan-editor.js',
  './js/ui/bilan-session.js',
  './js/ui/body-paths.js',
  './js/ui/bodychart.js',
  './js/ui/form-renderer.js',
  './js/ui/programme-editor.js',
  './js/ui/screens/common.js',
  './js/ui/screens/fiche-papier-action.js',
  './js/ui/screens/patient-form.js',
  './js/ui/screens/patient.js',
  './js/ui/screens/patients.js',
  './js/ui/screens/pdf.js',
  './js/ui/screens/programme-pdf-action.js',
  './js/ui/screens/settings.js',
  './js/ui/signature.js',
  './js/utils.js',
  './vendor/pdfmake/pdfmake.min.js',
  './vendor/pdfmake/vfs_fonts.js',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // Caches named 'kinebilan-v1'..'kinebilan-v3' come from versions whose page cannot show the update banner:
    // for that single transition the new worker activates at once (previous behaviour).
    const legacy = (await caches.keys()).some(k => /^kinebilan-v\d+$/.test(k));
    const cache = await caches.open(CACHE_NAME);
    // 'no-cache' = conditional request: files the page has just downloaded come back as 304 from the HTTP cache
    // (no second download on the first visit, OPT-4) while a stale HTTP copy is never stored as the new version.
    // Individual adds: a missing file must not abort the install.
    await Promise.all(PRECACHE.map(url =>
      cache.add(new Request(url, { cache: 'no-cache' })).catch(err => console.warn('[sw] précache ignoré :', url, err))));
    if (legacy) await self.skipWaiting();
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
  if (event.data === 'SKIP_WAITING' || event.data === 'skipWaiting') self.skipWaiting();
});
