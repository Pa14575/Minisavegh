// MINISAVE CUSTOMER SERVICE WORKER
// Save Small. Grow Big.

const CACHE_NAME = "minisave-customer-v6";

const APP_FILES = [
  "/",
  "/index.html",
  "/manifest.json",
  "/icon.svg",
  "/icon-192.png",
  "/icon.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// RECEIVE PUSH NOTIFICATIONS
self.addEventListener("push", event => {
  let payload = {};

  if (event.data) {
    try {
      payload = event.data.json();
    } catch (error) {
      payload = { message: event.data.text() };
    }
  }

  const title = payload.title || "MINISAVE";
  const options = {
    body: payload.message || payload.body || "You have a new MINISAVE announcement.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: {
      url: payload.url || "/"
    },
    vibrate: [200, 100, 200],
    tag: "minisave-announcement",
    renotify: true
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// OPEN MINISAVE WHEN CUSTOMER TAPS NOTIFICATION
self.addEventListener("notificationclick", event => {
  event.notification.close();

  const targetUrl = new URL(
    event.notification.data?.url || "/",
    self.location.origin
  ).href;

  event.waitUntil(
    self.clients.matchAll({
      type: "window",
      includeUncontrolled: true
    }).then(clientList => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          return client.navigate(targetUrl).then(c => c ? c.focus() : client.focus());
        }
      }

      return self.clients.openWindow(targetUrl);
    })
  );
});

// OFFLINE CACHING
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;

  // Never cache Supabase requests.
  if (
    url.pathname.includes("/auth/") ||
    url.pathname.includes("/rest/") ||
    url.pathname.includes("/functions/")
  ) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME)
            .then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        return cached ||
          (request.mode === "navigate"
            ? caches.match("/index.html")
            : Response.error());
      })
  );
});
