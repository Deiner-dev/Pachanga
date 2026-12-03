// Service worker: guarda el juego en el teléfono para que abra sin internet.
// Cuando cambies cualquier archivo del juego, sube el número de VERSION para que los teléfonos lo actualicen.
const VERSION = 'pachanga-v3';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './script/script.js',
  './script/vendor/qrcode.js',
  './script/vendor/jsQR.js',
  './script/vendor/peerjs.min.js',
  './fonts/lilita-one-latin.woff2',
  './fonts/nunito-latin.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Primero lo guardado (rápido y sin internet); si hay red, se actualiza en segundo plano.
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // la configuración y el servidor de salas siempre van a la red, nunca a lo guardado
  if (url.pathname.endsWith('/config.json') || url.pathname.includes('/peerjs')) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: true }) ||
      (req.mode === 'navigate' ? await cache.match('./index.html') : null);
    const net = fetch(req).then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response('Sin conexión', { status: 503, statusText: 'Offline' });
  }));
});
