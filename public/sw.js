// Offline support. API answers are never stored here: the last live status of each
// train is kept in IndexedDB (lib/offline-db.ts), where its age can be shown.
const CACHE = 'railgaadi-v1';
const SHELL = ['/', '/favorites', '/manifest.json', '/train-index.json', '/stations-coords.json'];
const DATA = ['/train-index.json', '/stations-coords.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function store(request, response) {
  if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

async function cacheFirst(request) {
  return (await caches.match(request)) ?? store(request, await fetch(request));
}

async function networkFirst(request) {
  try {
    return await store(request, await fetch(request));
  } catch (err) {
    const saved = await caches.match(request, { ignoreVary: true });
    if (saved) return saved;
    if (request.mode === 'navigate') return (await caches.match('/', { ignoreVary: true })) ?? Response.error();
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (url.pathname.startsWith('/_next/static/')) event.respondWith(cacheFirst(request));
  else if (request.mode === 'navigate' || DATA.includes(url.pathname) || url.pathname.startsWith('/icons/')) event.respondWith(networkFirst(request));
});
