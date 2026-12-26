/* PlayDuel service worker — precache the whole app shell for offline play */
const VERSION = 'playduel-v1.3.1';
const ASSETS = [
  './',
  './index.html',
  './game.html',
  './css/style.css',
  './manifest.webmanifest',
  './js/core.js',
  './js/ads.js',
  './js/catalog.js',
  './js/apps.js',
  './js/hub.js',
  './js/shell.js',
  './js/games/cuppong.js',
  './js/games/archery.js',
  './js/games/darts.js',
  './js/games/minigolf.js',
  './js/games/seabattle.js',
  './js/games/mancala.js',
  './js/games/basketball.js',
  './js/games/quizrush.js',
  './js/games/doodleduel.js',
  './js/games/bankshot.js',
  './js/games/lanerush.js',
  './js/games/gambit.js',
  './js/games/wordswarm.js',
  './js/games/tiletangle.js',
  './js/games/chromaclash.js',
  './js/games/partydeck.js',
  './js/games/bibletrivia.js',
  './js/games/versle.js',
  './js/games/turbocircuit.js',
  './js/games/apexgp.js',
  './js/bible-qb.js',
  './js/versle-data.js',
  './js/vendor/qrcode.js',
  './js/words.js',
  './js/words-ext.js',
  './icons/mark.svg',
  './icons/favicon.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/umoja/') !== -1) return; // hosted Umoja app has its own service worker

  if (req.mode === 'navigate') {
    // Pages carry query params (?g=, ?m=) handled in JS — serve the cached shell.
    event.respondWith(
      fetch(req).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(hit => {
      if (hit) return hit;
      return fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
