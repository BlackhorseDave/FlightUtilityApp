const CACHE_NAME = "flight-utility-pwa-v30";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./lib/mgrs.js",
  "./THIRD-PARTY-NOTICES.md",
  "./icons/icon-192.svg",
  "./icons/icon-512.svg",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => /^flight-utility-pwa-v\d+$/.test(key) && key !== CACHE_NAME)
        .map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;

      return fetch(event.request).catch(() => {
        if (event.request.mode === "navigate") {
          return caches.match("./index.html");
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
