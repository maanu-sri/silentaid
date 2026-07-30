const CACHE_NAME = 'silentaid-v2';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/js/crypto.js',
  '/js/shake.js',
  '/js/sos.js',
  '/js/app.js'
];

// Install Lifecycle Event — precache the full app shell so a fresh
// install can work offline even before the user has gone online once.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// Activation Lifecycle Event — clean up old cache versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Network Fetch Interception — stale-while-revalidate:
// serve from cache instantly if available, refresh cache in the
// background, and fall back to the cached app shell if offline.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
          }
          return networkResponse;
        })
        .catch(() => {
          // Network failed (offline) — fall back to cached app shell for navigations
          if (event.request.mode === 'navigate') {
            return caches.match('/index.html');
          }
          return cachedResponse;
        });

      return cachedResponse || fetchPromise;
    })
  );
});