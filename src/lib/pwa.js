import { createStore, useStore } from './store'

/** État PWA : installation possible, mise à jour prête, mise à jour en cours. */
export const pwa = createStore({ canInstall: false, updateReady: false, updating: false })
let deferredPrompt = null
let registration = null

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferredPrompt = e
  pwa.set({ canInstall: true })
})
window.addEventListener('appinstalled', () => {
  deferredPrompt = null
  pwa.set({ canInstall: false })
})

export async function installApp() {
  if (!deferredPrompt) return
  deferredPrompt.prompt()
  await deferredPrompt.userChoice
  deferredPrompt = null
  pwa.set({ canInstall: false })
}

export function applyUpdate() {
  pwa.set({ updating: true })
  if (registration?.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' })
  else window.location.reload()
}

export function dismissUpdate() {
  pwa.set({ updateReady: false })
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return

  // le nouveau service worker ne prend la main que si l'utilisateur accepte la mise à jour
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (pwa.get().updating) window.location.reload()
  })

  window.addEventListener('load', async () => {
    try {
      registration = await navigator.serviceWorker.register('/sw.js')
    } catch { return }

    const watchWorker = (worker) => {
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) pwa.set({ updateReady: true })
      })
    }
    if (registration.waiting && navigator.serviceWorker.controller) pwa.set({ updateReady: true })
    if (registration.installing) watchWorker(registration.installing)
    registration.addEventListener('updatefound', () => registration.installing && watchWorker(registration.installing))

    const check = () => registration.update().catch(() => {})
    setInterval(check, 60 * 60 * 1000)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check() })
  })
}

export const usePwa = () => useStore(pwa)
