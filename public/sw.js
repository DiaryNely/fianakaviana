// Service worker : coquille de l'app hors ligne ; les données (/api) passent toujours par le réseau,
// avec repli sur la dernière réponse en lecture pour consulter un arbre déjà visité sans connexion.
const VERSION = 'v2'
const SHELL = `genea-shell-${VERSION}`
const DATA = `genea-data-${VERSION}`

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/', '/manifest.webmanifest', '/favicon.svg'])))
})

// La mise à jour s'applique quand l'utilisateur la valide (fenêtre « Nouvelle version disponible »).
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, DATA].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (url.origin !== location.origin) return // polices Google : laissées au navigateur

  if (url.pathname.startsWith('/api/')) {
    // jamais de cache pour l'authentification
    if (/^\/api\/(session|login|logout)/.test(url.pathname) || req.headers.get('authorization')) return
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(DATA).then((c) => c.put(req, copy)) }
          return res
        })
        .catch(() => caches.match(req).then((hit) => hit || new Response(JSON.stringify({ error: 'Hors ligne' }), { status: 503, headers: { 'Content-Type': 'application/json' } })))
    )
    return
  }

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/')))
    return
  }

  // assets hashés : cache d'abord
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)) }
      return res
    }))
  )
})
