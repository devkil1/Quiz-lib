/* QuizLib service worker — bump CACHE_VERSION after changing static files. */
const CACHE_VERSION = 'v5';
const CACHE_NAME = 'quizlib-' + CACHE_VERSION;

const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './manifest.json',
  './fonts/open-sans-latin.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

async function precacheQuizzes(cache) {
  try {
    const response = await fetch('./quizzes/index.json', { cache: 'no-store' });
    if (!response.ok) return;
    const catalogueCopy = response.clone();
    const catalogue = await response.json();
    await cache.put('./quizzes/index.json', catalogueCopy);

    await Promise.all(catalogue.map(async (item) => {
      const url = './quizzes/' + encodeURIComponent(item.filename);
      if (await cache.match(url)) return;
      const quizResponse = await fetch(url);
      if (quizResponse.ok) await cache.put(url, quizResponse);
    }));
  } catch (error) {
    /* Offline during install — quizzes will be cached on first online use. */
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await precacheQuizzes(cache);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put('./index.html', response.clone());
        }
        return response;
      } catch (error) {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  // Quiz data: network-first so newly added quizzes appear, cached copy for offline.
  if (url.pathname.endsWith('.json')) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        return (await caches.match(request)) || Response.error();
      }
    })());
    return;
  }

  // Static assets: cache-first.
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  })());
});
