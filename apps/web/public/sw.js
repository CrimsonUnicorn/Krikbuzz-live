/* global self, caches, fetch, Request, Response, URL */
const shell = "krikbuzz-shell-v1";
const launchPage = "/matches/demo";
const core = ["/matches", launchPage];
const offlinePage = "/offline.html";
const publicFiles = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-512.png",
];

function isPublicPage(path) {
  return core.includes(path) || /^\/matches\/[^/?#]+$/.test(path);
}

function isStaticAsset(url) {
  return url.origin === self.location.origin && url.pathname.startsWith("/_next/static/");
}

async function warmPage(cache, path) {
  if (!isPublicPage(path)) return;
  const response = await fetch(path, { credentials: "omit", cache: "no-cache", redirect: "error" });
  if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) return;
  // Hydration needs the scripts and styles referenced by this exact HTML build.
  const html = await response.clone().text();
  const assets = new Set(
    [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"\s]+)"/g)].map(([, value]) => value),
  );
  await Promise.all(
    [...assets].map(async (url) => {
      if (!(await cache.match(url))) await cache.add(new Request(url, { credentials: "omit" }));
    }),
  );
  await cache.put(path, response);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(shell);
      await cache.addAll([offlinePage, ...publicFiles]);
      await Promise.allSettled(core.map((path) => warmPage(cache, path)));
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("krikbuzz-shell-") && name !== shell)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const { path } = event.data ?? {};
  if (event.data?.type !== "warm-page" || typeof path !== "string" || !isPublicPage(path)) return;
  event.waitUntil(
    caches
      .open(shell)
      .then((cache) => warmPage(cache, path))
      .catch(() => undefined),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    request.method !== "GET" ||
    request.headers.has("authorization") ||
    /^\/(?:api|ws)(?:\/|$)/.test(url.pathname)
  )
    return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(shell);
        if (url.pathname === "/" && (await cache.match(launchPage)))
          return Response.redirect(new URL(launchPage, url));
        const page = isPublicPage(url.pathname) ? await cache.match(url.pathname) : undefined;
        return page ?? (await cache.match(offlinePage)) ?? Response.error();
      }),
    );
  } else if (isStaticAsset(url) || publicFiles.includes(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(shell).catch(() => undefined);
        const saved = await cache?.match(request);
        if (saved) return saved;
        const response = await fetch(request);
        if (response.ok && !response.redirected && response.status === 200) {
          await cache?.put(request, response.clone()).catch(() => undefined);
        }
        return response;
      })(),
    );
  }
});
