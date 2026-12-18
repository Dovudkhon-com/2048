// The production build injects a content hash and the complete app shell.
const prefix = '2048-shell-'
const cacheName = prefix + __VERSION__
const paths = __ASSETS__
const scope = self.registration.scope
const pages = new Set([scope, new URL('index.html', scope).href])

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(paths.map((path) => new Request(new URL(path, scope), { cache: 'reload' }))),
      ),
  )
})

// Let existing tabs keep their matching assets until they close.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== cacheName)
          .map((key) => caches.delete(key)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const url = new URL(request.url)
  // Keep the browser's query string for Daily while serving the same HTML.
  const page = request.mode === 'navigate' && pages.has(url.origin + url.pathname)
  const path = page ? 'index.html' : request.url.slice(scope.length)
  if (!paths.includes(path)) return
  event.respondWith(
    caches
      .open(cacheName)
      .then(async (cache) => (await cache.match(new URL(path, scope))) ?? fetch(request)),
  )
})
