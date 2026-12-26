/* ==========================================================================
   SAI SRINIVASA AUTOMOBILES — PUBLIC SERVICE WORKER
   Strict rule: NEVER cache private owner routes, API calls, or auth tokens.
   Network-first for HTML, CSS, JS, and manifest so installed PWAs stay fresh.
   ========================================================================== */

const CACHE_VERSION = 'sai-auto-public-v9';
const PRECACHE_ASSETS = [
  '/',
  '/?source=pwa',
  '/index.html',
  '/spare-parts.html',
  '/style.css',
  '/style.css?v=9',
  '/script.js',
  '/script.js?v=9',
  '/pwa.js',
  '/pwa.js?v=9',
  '/manifest.json',
  '/manifest.json?v=9',
  '/favicon.ico',
  '/icons/pwa-192x192.png?v=9',
  '/icons/pwa-512x512.png?v=9',
  '/icons/pwa-maskable-512x512.png?v=9',
  '/icons/apple-touch-icon.png?v=9',
  '/src/assets/images/hero_all_vehicles_1798125100050.jpg',
  '/src/assets/images/hero_motorcycle_workshop_1798122714736.jpg',
  '/src/assets/images/hero_tractor_workshop_1798122717303.jpg',
  '/src/assets/images/hero_car_spares_1798122714815.jpg',
  '/src/assets/images/parts_drivetrain_engine_1798122718336.jpg'
];

const NEVER_CACHE_PATHS = [
  '/api/',
  '/owner',
  '/owner.html',
  '/owner.js',
  '/owner.css',
  '/owner-login',
  '/owner-login.html',
  '/owner-login.js',
  '/vendor/supabase.js'
];

function shouldBypassCache(request) {
  if (request.method !== 'GET') return true;
  if (request.headers.get('authorization')) return true;

  let url;
  try {
    url = new URL(request.url);
  } catch (_) {
    return true;
  }

  // Never cache Supabase API/Auth or any private/API endpoint
  if (url.hostname.includes('supabase.co')) return true;
  if (url.origin === self.location.origin) {
    for (const prefix of NEVER_CACHE_PATHS) {
      if (url.pathname === prefix || url.pathname.startsWith(prefix)) {
        return true;
      }
    }
  }

  return false;
}

function matchCachedWithPathFallback(request) {
  return caches.match(request).then((exact) => {
    if (exact) return exact;
    try {
      const url = new URL(request.url);
      if (url.origin === self.location.origin) {
        return caches.match(url.pathname);
      }
    } catch (_) {
      /* ignore */
    }
    return undefined;
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) =>
        Promise.all(
          PRECACHE_ASSETS.map((asset) =>
            fetch(new Request(asset, { cache: 'reload', credentials: 'same-origin' }))
              .then((res) => (res && res.ok ? cache.put(asset, res) : null))
              .catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (shouldBypassCache(request)) return;

  const url = new URL(request.url);

  // Network-first for HTML navigations.
  // Do NOT pass init overrides (e.g. { cache: 'no-cache' }) to a navigate Request,
  // as Chromium/WebAPK can reject it across redirects and fall back to stale cache.
  if (request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          matchCachedWithPathFallback(request).then((cached) => cached || caches.match('/index.html'))
        )
    );
    return;
  }

  // Network-first for public CSS, JS, and manifest using a fresh non-navigate Request
  const isCoreAsset =
    url.origin === self.location.origin &&
    /\.(css|js|json)$/i.test(url.pathname);

  if (isCoreAsset) {
    event.respondWith(
      fetch(new Request(request.url, { cache: 'no-cache', credentials: 'same-origin' }))
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => matchCachedWithPathFallback(request))
    );
    return;
  }

  // Cache-first for public static fonts and images
  const isFontOrImage =
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com' ||
    url.pathname.startsWith('/src/assets/images/') ||
    url.pathname.startsWith('/icons/') ||
    /\.(jpg|jpeg|png|webp|svg|woff2?)$/i.test(url.pathname);

  if (isFontOrImage) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && (response.ok || response.type === 'opaque')) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        });
      })
    );
  }
});
