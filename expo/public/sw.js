/* global self, caches */
const CACHE = 'l2-expo-public-v2';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add('/offline.html')).then(() => self.skipWaiting()));
});

// Also clears the caches the old Next.js app's service worker left on myl2.app.
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE).catch(() => undefined);
      try {
        const response = await fetch(request);
        const cacheable = response.ok && !response.redirected &&
          response.headers.get('content-type')?.includes('text/html') &&
          !/\b(?:no-store|private)\b/i.test(response.headers.get('cache-control') ?? '') &&
          !/^\/(?:sign-in|sign-up|sso-callback|verify-email|login)(?:\/|$)/.test(url.pathname);
        if (cacheable && cache) await cache.put(request, response.clone()).catch(() => {});
        if (response.status < 500) return response;
      } catch {
        // A previously visited shell can still open when the network is down.
      }
      return (await cache?.match(request)) ?? (await cache?.match('/offline.html')) ?? Response.error();
    })());
  } else if (url.pathname.startsWith('/_expo/static/')) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const stored = await cache.match(request);
      if (stored) return stored;
      const response = await fetch(request);
      if (response.ok && !response.redirected) await cache.put(request, response.clone());
      return response;
    }));
  }
});

self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() ?? {}; } catch { /* A generic reminder still opens L2. */ }
  event.waitUntil(self.registration.showNotification(data.title || 'L2', {
    body: data.body || 'Your coach is ready.', icon: '/icons/icon-192.png', badge: '/icons/icon-192.png',
    data: { url: data.url && data.url !== '/' ? data.url : '/home' },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/home', self.location.origin);
  const url = target.origin === self.location.origin ? target.href : `${self.location.origin}/home`;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
    const existing = windows.find(client => client.url === url);
    return existing ? existing.focus() : self.clients.openWindow(url);
  }));
});
