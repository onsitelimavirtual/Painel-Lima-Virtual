/* DivulgaCerto — Service Worker estável
 * Estratégia: navegação network-first; recursos estáticos com fallback em cache.
 * Só remove caches pertencentes a esta aplicação.
 */
const CACHE = "divulgacerto-static-v2-3";
const CACHE_PREFIX = "divulgacerto-static-";
const CORE = [
  "./",
  "./index.html",
  "./DivulgaCerto-Android.html",
  "./config.js",
  "./manifest.webmanifest",
  "./termos.html",
  "./privacidade.html",
  "./styles.css",
  "./divulgacerto-marca.png",
  "./divulgacerto-icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.allSettled(CORE.map(async path => {
      try {
        const response = await fetch(path, { cache: "reload" });
        if (response.ok) await cache.put(path, response);
      } catch (_) {
        // Falhas individuais de rede não impedem a instalação do PWA.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: "no-store" });
        if (response && response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (_) {
        return (await caches.match(request))
          || (await caches.match("./index.html"))
          || (await caches.match("./DivulgaCerto-Android.html"))
          || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === "basic") {
        const cache = await caches.open(CACHE);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (_) {
      return Response.error();
    }
  })());
});
