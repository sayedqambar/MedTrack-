/* MedTrack Service Worker — offline-first shell, network-first API */
const CACHE = 'medtrack-v2';

const SHELL = [
  '/',
  '/index.html',
  '/login.html',
  '/register.html',
  '/dashboard.html',
  '/upcoming.html',
  '/taken-history.html',
  '/notifications.html',
  '/profile.html',
  '/style.css',
  '/user-shell.css',
  '/common.js',
  '/user-common.js',
  '/chatbot.js',
  '/pw-strength.js',
  '/pages/home.js',
  '/pages/login.js',
  '/pages/register.js',
  '/pages/upcoming.js',
  '/pages/notifications.js',
  '/pages/profile.js',
  '/pages/taken-history.js',
  '/pages/dashboard.js',
  '/images/medtrack-logo.svg',
  '/images/medtrack-logo-white.svg',
  '/images/medtrack-logo.png',
  '/manifest.json',
];

/* ── Install: pre-cache the app shell ── */
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(SHELL);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

/* ── Activate: delete old caches ── */
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

/* ── Fetch strategy ── */
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) return;

  // API calls: network-first, fall back to a simple offline JSON response
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(networkFirstApi(e.request));
    return;
  }

  // Static assets & pages: cache-first
  e.respondWith(cacheFirst(e.request));
});

/* Network-first for API: try network, on failure return offline stub */
function networkFirstApi(request) {
  return fetch(request).catch(function () {
    return new Response(
      JSON.stringify({ error: 'offline', message: 'You are offline. Please reconnect.' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  });
}

/* Cache-first for shell assets */
function cacheFirst(request) {
  return caches.match(request).then(function (cached) {
    if (cached) return cached;
    return fetch(request).then(function (response) {
      // Cache successful GET responses
      if (request.method === 'GET' && response.status === 200) {
        var clone = response.clone();
        caches.open(CACHE).then(function (cache) { cache.put(request, clone); });
      }
      return response;
    }).catch(function () {
      // For navigation requests, serve dashboard as fallback
      if (request.mode === 'navigate') {
        return caches.match('/dashboard.html');
      }
    });
  });
}
