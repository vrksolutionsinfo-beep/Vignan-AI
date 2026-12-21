const shell = "vignan-shell-9";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(shell);
      const response = await fetch("/offline");
      if (!response.ok) throw Error("Offline page missing");
      const html = await response.clone().text();
      await cache.put("/offline", response);
      const assets = Array.from(
        new Set(
          Array.from(
            html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g),
            (m) => m[1],
          ),
        ),
      );
      await cache.addAll([...assets, "/river.svg", "/icon.svg"]);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (/^vignan-shell-\d+$/.test(key) && key !== shell)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin || event.request.method !== "GET") return;
  if (event.request.mode === "navigate")
    event.respondWith(
      fetch(event.request).catch(() =>
        url.pathname === "/offline" ? caches.match("/offline") :
          Response.redirect(new URL("/offline", location.origin).href, 302)),
    );
  else if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/river.svg"
  ) {
    const isLocal =
      url.hostname === "localhost" || url.hostname === "127.0.0.1";
    event.respondWith(
      isLocal
        ? fetch(event.request).catch(() => caches.match(event.request))
        : caches.match(event.request).then((r) => r || fetch(event.request)),
    );
  }
});
self.addEventListener("push", (event) => {
  const data = event.data.json();
  event.waitUntil(
    self.registration.showNotification("Jalaraksha AI", {
      body: data.text,
      tag: String(data.id),
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow("/alerts"));
});
