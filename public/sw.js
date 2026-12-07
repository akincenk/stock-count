// Offline app shell. The build (build/precache.ts) fills in PRECACHE with every built file and
// names CACHE after their contents. Only those files are served from the cache; everything else,
// above all the API calls with the X-API-Key header, goes to the network untouched.
const PRECACHE = /* PRECACHE */ [];
const CACHE = "stock-count-dev";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
});

// An update waits until the page asks for it, so the app is never reloaded in the middle of a scan.
self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  // Any page load gets the cached index.html; other requests only when the exact file was precached.
  const key = req.mode === "navigate" ? "/" : url.pathname;
  if (!PRECACHE.includes(key)) return;
  // Cache first: a weak signal at the back of the warehouse must not hold up opening the app.
  // The files are fixed for this build; a new build comes with a new service worker.
  // ignoreVary: module scripts carry an Origin header the precache requests did not.
  event.respondWith(caches.match(key, { ignoreVary: true }).then((hit) => hit ?? fetch(req)));
});
