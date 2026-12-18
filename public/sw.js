// Service Worker for Waymark
const CACHE_NAME = "waymark-v6";
const STATIC_ASSETS = [
  "/favicon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/manifest.webmanifest",
];

// Install: Cache initial static shell assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(STATIC_ASSETS).catch((err) => {
          console.warn("[SW] Cache populate warning:", err);
        });
      })
      .then(() => self.skipWaiting()),
  );
});

// Activate: Clean up old caches & take immediate control
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        return Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
        );
      })
      .then(() => self.clients.claim()),
  );
});

// Fetch: Network-first for navigation, cache-first with network fallback for assets
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Skip Vite HMR / internal files in development and API routes
  if (
    url.pathname.startsWith("/@vite") ||
    url.pathname.startsWith("/@fs") ||
    url.pathname.startsWith("/@id") ||
    url.pathname.startsWith("/api/") ||
    url.pathname.includes("node_modules")
  ) {
    return;
  }

  // HTML navigation requests: network first, fall back to cached shell
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/", copy));
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match(request).then((cached) => cached || caches.match("/"));
        }),
    );
    return;
  }

  // Only cache-first for content-hashed /assets/ or known static icons; network-first otherwise
  const isImmutableAsset =
    url.pathname.startsWith("/assets/") || STATIC_ASSETS.includes(url.pathname);

  if (!isImmutableAsset) {
    event.respondWith(fetch(request).catch(() => caches.match(request)));
    return;
  }

  // Static assets: cache first, fall back to network
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(request)
        .then((networkResponse) => {
          if (
            !networkResponse ||
            networkResponse.status !== 200 ||
            networkResponse.type !== "basic"
          ) {
            return networkResponse;
          }
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
          return networkResponse;
        })
        .catch(() => {
          return cachedResponse;
        });
    }),
  );
});

// Push payloads intentionally contain no private goal or task text.
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    const parsed = event.data ? event.data.json() : {};
    payload = parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    payload = { body: event.data?.text() };
  }

  const title =
    typeof payload.title === "string" ? payload.title : "Waymaker reminder";
  const body =
    typeof payload.body === "string"
      ? payload.body
      : "You have a reminder due. Open Waymaker to view it.";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon-192.png",
      badge: "/favicon.svg",
      tag: typeof payload.tag === "string" ? payload.tag : "waymaker-reminder",
      data: { url: "/" },
    }),
  );
});

// Notification click event: Focus or open app
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    (async () => {
      const target = new URL("/", self.location.origin);
      const clientList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of clientList) {
        if (new URL(client.url).origin !== self.location.origin) continue;
        if ("navigate" in client) await client.navigate(target.href);
        return client.focus();
      }
      return self.clients.openWindow(target.href);
    })(),
  );
});
