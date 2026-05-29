const CACHE_NAME = "my-pwa-sample-v1";

const CORE_ASSETS = [
    "/",
    "/index.html",
    "/manifest.json",
    "/favicon.ico",
    "/logo192.png",
    "/logo512.png",
];

// Install: pre-cache the app shell
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS);
    })
  );
});


// Activate Service Worker
self.addEventListener("activate", (event) => {
    event.waitUntil(
  caches.keys().then((names) => 
    Promise.all(
    names
    .filter((name) => name !== CACHE_NAME) 
    .map((name) => caches.delete(name))
    )
   )
 );
self.clients.claim();
});

// Cache First Strategy
async function cacheFirst(request) {
const cache = await caches.open(CACHE_NAME); 
const cached = await cache.match(request);

if (cached) return cached;

const networkResponse = await fetch(request); 
cache.put(request, networkResponse.clone());
return networkResponse;
}

// Network First Strategy
async function networkFirst(request) { const cache = await caches.open(CACHE_NAME);
    try {
        const networkResponse = await fetch(request);
        cache.put(request, networkResponse.clone());
        return networkResponse;
    } catch {
        return cache.match(request);
    }
}

// Fetch Handler
self.addEventListener("fetch", (event) => {
    const request = event.request;

    // Use Network First for all requests to ensure updates are seen immediately
    // Only fall back to cache if the network is unavailable
    event.respondWith(networkFirst(request));
});