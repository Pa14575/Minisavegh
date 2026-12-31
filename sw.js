// MINISAVE CUSTOMER SERVICE WORKER
// Save Small. Grow Big.
const CACHE_NAME = "minisave-customer-v35";
const APP_FILES = ["/", "/index.html", "/manifest.json", "/icon.svg", "/icon-192.png", "/icon.png", "/340280.jpg", "/340281.jpg", "/340367.jpg", "/340441.jpg", "/340644.jpg", "/340645.jpg"];

self.addEventListener("install", event => {
  // One missing file no longer stops the whole install
  event.waitUntil(caches.open(CACHE_NAME).then(cache =>
    Promise.allSettled(APP_FILES.map(file => cache.add(file)))));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME && k !== "minisave-splash").map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// RECEIVE PUSH NOTIFICATIONS
self.addEventListener("push", event => {
  let payload = {};
  if (event.data) {
    try { payload = event.data.json(); }
    catch (error) { payload = { message: event.data.text() }; }
  }
  event.waitUntil(self.registration.showNotification(payload.title || "MINISAVE", {
    body: payload.message || payload.body || "You have a new MINISAVE announcement.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: { url: payload.url || "/" },
    vibrate: [200, 100, 200],
    tag: "minisave-announcement",
    renotify: true
  }));
});

// OPEN MINISAVE WHEN CUSTOMER TAPS NOTIFICATION
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const client of list) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        return client.navigate(targetUrl).then(c => c ? c.focus() : client.focus());
      }
    }
    return self.clients.openWindow(targetUrl);
  }));
});

// OFFLINE CACHING
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Never cache Supabase requests.
  if (["/auth/", "/rest/", "/functions/"].some(p => url.pathname.includes(p))) return;

  event.respondWith(fetch(request)
    .then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      }
      return response;
    })
    .catch(async () => await caches.match(request) ||
      (request.mode === "navigate" ? caches.match("/index.html") : Response.error())));
});
