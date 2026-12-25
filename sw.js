const CACHE_NAME = "magic-vocab-island-v5";

const APP_SHELL_URLS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./js/words.js",
  "./js/app.js",
  "./assets/words/desk.jpg",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

const RUNTIME_CDN_HOSTS = [
  "cdn.tailwindcss.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "cdn.jsdelivr.net"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL_URLS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  // Do not cache Wikimedia live photo search API requests
  if (url.hostname === "commons.wikimedia.org" || url.hostname === "upload.wikimedia.org") {
    return;
  }

  // Navigation requests: network-first, fallback to cached index.html for offline SPA support
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then(function (res) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
          return res;
        })
        .catch(function () {
          return caches.match("./index.html");
        })
    );
    return;
  }

  // Local assets & trusted CDNs (Tailwind, Google Fonts, Twemoji): Stale-While-Revalidate
  var isSameOrigin = url.origin === self.location.origin;
  var isTrustedCdn = RUNTIME_CDN_HOSTS.indexOf(url.hostname) !== -1;
  if (!isSameOrigin && !isTrustedCdn) return;

  event.respondWith(
    caches.match(req).then(function (cached) {
      var fetchPromise = fetch(req)
        .then(function (networkRes) {
          if (networkRes && (networkRes.status === 200 || networkRes.type === "opaque")) {
            var copy = networkRes.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(req, copy);
            });
          }
          return networkRes;
        })
        .catch(function () {
          return cached;
        });

      return cached || fetchPromise;
    })
  );
});
