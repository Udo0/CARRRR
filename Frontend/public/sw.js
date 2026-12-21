const CACHE_PREFIX = 'carrr-offline-'
const CACHE_NAME = CACHE_PREFIX + 'v1'
const OFFLINE_URL = '/offline.html'

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch(OFFLINE_URL, {
      cache: 'reload',
      credentials: 'omit',
    })

    if (!response.ok ||
        !(await response.clone().text()).includes('data-carrr-offline')) {
      throw new Error('Offline page unavailable')
    }

    const cache = await caches.open(CACHE_NAME)
    await cache.put(OFFLINE_URL, response)
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) {
        await caches.delete(name)
      }
    }

    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    /^\/api(?:\/|$)/i.test(url.pathname) ||
    request.headers.has('Authorization') ||
    request.mode !== 'navigate'
  ) return

  event.respondWith(
    fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME)

      return await cache.match(OFFLINE_URL) ||
        new Response('Connection unavailable', { status: 503 })
    })
  )
})
