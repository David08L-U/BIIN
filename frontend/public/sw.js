const CACHE_VERSION = 'biin-pwa-v1'
const FONTS_CACHE = 'biin-fonts-v1'
const BUILD_ASSETS = []

const SHELL_URLS = Array.from(
  new Set([
    '/',
    '/index.html',
    '/manifest.webmanifest',
    '/favicon.svg',
    '/icons/apple-touch-icon.png',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/icons/icon-maskable-512.png',
    ...BUILD_ASSETS,
  ]),
)

const STATIC_EXT = /\.(?:js|css|png|jpg|jpeg|webp|svg|woff2?)$/i
const GOOGLE_FONTS_ORIGINS = new Set([
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com',
])

// Ignora cabeceras Vary (ej. Vary: Origin en vite preview o CDN) al buscar módulos ES dinámicos.
const MATCH_OPTS = { ignoreVary: true }

async function buscarEnCache(cache, request, pathname) {
  const directo = await cache.match(request, MATCH_OPTS)
  if (directo) return directo
  if (pathname) return cache.match(pathname, MATCH_OPTS)
  return undefined
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then(async cache => {
        await Promise.all(
          SHELL_URLS.map(async url => {
            const resp = await fetch(new Request(url, { cache: 'reload' }))
            if (!resp.ok) throw new Error(`Fallo al precachear ${url}: ${resp.status}`)
            await cache.put(url, resp)
          }),
        )
      })
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', event => {
  const validCaches = new Set([CACHE_VERSION, FONTS_CACHE])
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => !validCaches.has(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Tipografía Lato e íconos Material Symbols: Stale-While-Revalidate para no perder íconos sin internet.
  if (GOOGLE_FONTS_ORIGINS.has(url.origin)) {
    event.respondWith(
      caches.open(FONTS_CACHE).then(async cache => {
        const cached = await cache.match(request, MATCH_OPTS)
        const networkFetch = fetch(request)
          .then(response => {
            if (response.ok || response.type === 'opaque') {
              void cache.put(request, response.clone())
            }
            return response
          })
          .catch(() => cached)

        return cached || networkFetch
      }),
    )
    return
  }

  if (url.origin !== self.location.origin) return

  // Regla de seguridad: nunca cachear /api/* en el Service Worker; los datos offline viven en IndexedDB.
  if (url.pathname.startsWith('/api/')) return

  // Navegación SPA: red primero con respaldo a index.html para abrir cualquier ruta sin conexión.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copia = response.clone()
            void caches.open(CACHE_VERSION).then(cache => cache.put('/index.html', copia))
          }
          return response
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_VERSION)
          return (
            (await cache.match('/index.html', MATCH_OPTS)) ||
            (await cache.match('/', MATCH_OPTS)) ||
            Response.error()
          )
        }),
    )
    return
  }

  // Bundles con hash de Vite (/assets/*.js, /assets/*.css): Cache-First ignorando Vary: Origin.
  if (url.pathname.startsWith('/assets/') && /\.(?:js|css)$/i.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_VERSION).then(async cache => {
        const cached = await buscarEnCache(cache, request, url.pathname)
        if (cached) return cached
        const response = await fetch(request)
        if (response.ok) void cache.put(url.pathname, response.clone())
        return response
      }),
    )
    return
  }

  // Otros recursos estáticos del mismo origen (imágenes, iconos, manifest).
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/favicon.svg' ||
    STATIC_EXT.test(url.pathname)
  ) {
    event.respondWith(
      caches.open(CACHE_VERSION).then(async cache => {
        const cached = await buscarEnCache(cache, request, url.pathname)
        const networkFetch = fetch(request)
          .then(response => {
            if (response.ok) void cache.put(url.pathname, response.clone())
            return response
          })
          .catch(() => cached)

        return cached || networkFetch
      }),
    )
  }
})
