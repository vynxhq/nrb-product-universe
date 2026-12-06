/* Offline tolerance for the NRB catalogue. Caches what was opened, so it opens again without a connection. */
const CACHE = 'nrb-' + '__NRB_SW_VERSION__'
const CORE = ['./', './catalogue/', './offline/', './data/index.json']
const OFFLINE = './offline/'
const TIMEOUT = 6000

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(CORE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Pages: the network first, so a new build is picked up; the cached copy when offline or slow.
  if (request.mode === 'navigate') {
    event.respondWith(
      Promise.race([fetch(request), timeout(TIMEOUT)])
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(request, copy))
          return response
        })
        .catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match(OFFLINE))),
    )
    return
  }

  // Data files: show what is cached, refresh in the background.
  if (url.pathname.includes('/data/')) {
    event.respondWith(
      caches.match(request).then((hit) => {
        const network = fetch(request)
          .then((response) => {
            if (response.ok) caches.open(CACHE).then((cache) => cache.put(request, response.clone()))
            return response
          })
          .catch(() => hit)
        return hit || network
      }),
    )
    return
  }

  // Scripts, styles, fonts, 3D models: cached on first use.
  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((response) => {
          if (response.ok) caches.open(CACHE).then((cache) => cache.put(request, response.clone()))
          return response
        }),
    ),
  )
})
