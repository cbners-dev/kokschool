/* King of Kings portal — limited-connectivity support.
 * A small app-shell service worker: navigation is network-first with an
 * offline fallback, and static assets (hashed JS/CSS, images, fonts) use
 * stale-while-revalidate so previously downloaded material stays available.
 * Bump CACHE when deploying breaking changes.
 */
const CACHE = 'kok-shell-v1';
const APP_SHELL = ['/', '/portal', '/manifest.webmanifest', '/favicon.png', '/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Do not interfere with dev/HMR or API traffic.
  if (url.pathname.startsWith('/@') || url.pathname.startsWith('/src/') || url.pathname.startsWith('/api/')) {
    return;
  }

  // SPA navigations: try the network, fall back to the cached app shell offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches
            .open(CACHE)
            .then((cache) => cache.put('/portal', copy))
            .catch(() => {});
          return response;
        })
        .catch(async () => {
          const cached = (await caches.match('/portal')) || (await caches.match('/'));
          return cached || Response.error();
        }),
    );
    return;
  }

  // Static assets: serve from cache immediately, refresh in the background.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE)
              .then((cache) => cache.put(request, copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
