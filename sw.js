const CACHE_NAME = "flight-utility-pwa-v31";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./lib/mgrs.js",
  "./THIRD-PARTY-NOTICES.md",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_ASSETS.map((asset) =>
        new Request(asset, { cache: "reload" })
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => /^flight-utility-pwa-v\d+$/.test(key) && key !== CACHE_NAME)
        .map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (!event.request.url.startsWith(self.registration.scope)) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      if (cached) return cached;

      return fetch(event.request).catch(() => {
        if (event.request.mode === "navigate") {
          return cache.match("./index.html");
        }

        throw new Error(`Offline asset unavailable: ${event.request.url}`);
      });
    })
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "CHECK_OFFLINE_READY") return;

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) =>
        Promise.all(APP_ASSETS.map((asset) => cache.match(asset)))
      )
      .then((assets) => {
        event.source?.postMessage({
          type: "OFFLINE_READY_RESULT",
          cacheName: CACHE_NAME,
          ready: assets.every(Boolean),
        });
      })
      .catch(() => {
        event.source?.postMessage({
          type: "OFFLINE_READY_RESULT",
          cacheName: CACHE_NAME,
          ready: false,
        });
      })
  );
});
