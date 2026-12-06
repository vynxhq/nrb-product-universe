/* Offline tolerance for the NRB catalogue. Caches what was opened, so it opens again without a connection. */
const CACHE = 'nrb-' + '__NRB_SW_VERSION__'
/* Saved when the worker is installed: the pages every route leads from, the data index, and the
   site's own script, style and typefaces (__NRB_PRECACHE__ is filled in by the build). Without these a
   page that was opened before the worker started would come back offline as text that cannot answer. */
const CORE = ['./', './catalogue/', './offline/', './data/index.json'].concat(__NRB_PRECACHE__)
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
          // the copy is kept before the answer is returned, so a page that has just been read is already
          // saved if the connection drops the next moment
          return caches.open(CACHE).then((cache) => cache.put(request, copy)).then(() => response)
        })
        .catch(() => caches.match(request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || caches.match(OFFLINE))),
    )
    return
  }

  // Data files: show what is cached, refresh in the background.
  if (url.pathname.includes('/data/')) {
    event.respondWith(
      caches.match(request, { ignoreSearch: true, ignoreVary: true }).then((hit) => {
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
    caches.match(request, { ignoreSearch: true, ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(request).then((response) => {
          if (response.ok) caches.open(CACHE).then((cache) => cache.put(request, response.clone()))
          return response
        }),
    ),
  )
})
