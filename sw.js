/* Keeps a copy of the game on the phone so it opens with no signal.
   VERSION is a fingerprint of the files below. After changing any of them run `node tools/version.js`,
   or installed copies will keep the old game. A test checks it. */
const VERSION = 'e4c3d3df73';
const FILES = [
  'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/map.js', 'js/data.js', 'js/engine.js', 'js/ui.js', 'js/install.js',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
];
const PREFIX = 'earth-in-balance-', CACHE = PREFIX + VERSION;

// All or nothing: if any file fails to download, the old copy stays in use.
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting())
));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()   // other games on the same address keep their own copies
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const want = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(want, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
