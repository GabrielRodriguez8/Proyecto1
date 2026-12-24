// Sin conexión: la app entera queda guardada. Red primero para no servir una versión vieja; si falla, la copia.
const CACHE = 'medicinas-v3';
const FICHEROS = ['./', 'index.html', 'styles.css', 'app.js', 'store.js', 'icono.svg', 'manifest.webmanifest', 'data/demo.js', 'data/muestra.js',
  ...['codigos', 'texto', 'contrato', 'lectura', 'seguridad', 'agenda', 'cima', 'prospecto'].map(f => `core/${f}.js`),
  ...['400', '700'].map(p => `fonts/atkinson-hyperlegible-latin-${p}-normal.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHEROS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))); } return r; })
    .catch(async () => await caches.match(e.request) ?? Response.error()));
});
