/* Gold Standard web app service worker - offline app shell. */
(function () {
  'use strict';

  var CACHE = 'gold-standard-web-__VERSION__';
  var ASSETS = [
    'app.html', 'app.js', 'app.css', 'ui.css', 'web.manifest.json',
    'lib/core.js', 'lib/market.js', 'lib/standalone.js', 'lib/mobile-bundle.js',
    'icons/icon-192.png', 'icons/icon-512.png',
    'gold-standard.user.js', 'bookmarklet.txt'
  ];

  self.addEventListener('install', function (event) {
    event.waitUntil(
      caches.open(CACHE).then(function (cache) {
        return Promise.all(ASSETS.map(function (url) {
          return cache.add(url).catch(function () { /* optional asset */ });
        }));
      }).then(function () { return self.skipWaiting(); })
    );
  });

  self.addEventListener('activate', function (event) {
    event.waitUntil(
      caches.keys().then(function (keys) {
        return Promise.all(keys.filter(function (key) { return key !== CACHE; })
          .map(function (key) { return caches.delete(key); }));
      }).then(function () { return self.clients.claim(); })
    );
  });

  self.addEventListener('fetch', function (event) {
    var request = event.request;
    if (request.method !== 'GET') return;
    var url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    event.respondWith(
      caches.match(request).then(function (cached) {
        return cached || fetch(request).then(function (response) {
          if (response && response.ok && response.type === 'basic') {
            var copy = response.clone();
            caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
          }
          return response;
        }).catch(function () {
          if (request.mode === 'navigate') return caches.match('app.html');
          return Response.error();
        });
      })
    );
  });
})();
