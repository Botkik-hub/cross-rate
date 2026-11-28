// Service worker: precache the app shell, cache-first for same-origin GET.
// Cross-origin requests (the rates API) are not touched.
const VERSION = '2026.11.28-10';
const PREFIX = 'kurs-shell-';
const CACHE = PREFIX + VERSION;

const PRECACHE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'data/currencies.json',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon-180.png',
  'js/main.js',
  'js/version.js',
  'js/store.js',
  'js/actions.js',
  'js/expr.js',
  'js/edit.js',
  'js/money.js',
  'js/typed.js',
  'js/rates.js',
  'js/storage.js',
  'js/list-url.js',
  'js/share.js',
  'js/currencies.js',
  'js/i18n.js',
  'js/pwa.js',
  'js/ui/dom.js',
  'js/ui/rows.js',
  'js/ui/keypad.js',
  'js/ui/toast.js',
  'js/ui/drag.js',
  'js/ui/sheet-manage.js',
  'js/ui/sheet-info.js',
  'js/ui/sheet-settings.js',
  'js/ui/sheet-share.js',
  'js/ui/sheet-help.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      // cache: 'reload' skips the HTTP cache so a new version never stores stale files.
      cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))),
    ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      caches
        .match('index.html', { cacheName: CACHE, ignoreSearch: true })
        .then((hit) => hit || fetch(req))
        .catch(() => caches.match('index.html', { ignoreSearch: true })),
    );
    return;
  }

  event.respondWith(
    caches.match(req, { cacheName: CACHE, ignoreSearch: true }).then((hit) => hit || fetch(req)),
  );
});
