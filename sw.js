const CACHE_NAME = "kalkulus1-pwa-v1";
const ASET_INTI = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./soal.json",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASET_INTI))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const salinan = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, salinan));
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});