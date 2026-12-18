import { reactive } from 'vue'

// État d'installation partagé (bouton « Installer l'application » dans la barre de navigation).
export const pwa = reactive({ canInstall: false, updateReady: false })
let deferredPrompt = null

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferredPrompt = e
  pwa.canInstall = true
})
window.addEventListener('appinstalled', () => {
  deferredPrompt = null
  pwa.canInstall = false
})

export async function installApp() {
  if (!deferredPrompt) return
  deferredPrompt.prompt()
  await deferredPrompt.userChoice
  deferredPrompt = null
  pwa.canInstall = false
}

let registration = null
let updating = false

export function applyUpdate() {
  updating = true
  if (registration?.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' })
  else location.reload()
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return

  // Le nouveau service worker prend le contrôle uniquement quand l'utilisateur accepte la mise à jour.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating) location.reload()
  })

  window.addEventListener('load', async () => {
    try {
      registration = await navigator.serviceWorker.register('/sw.js')
    } catch { return }

    const notify = (worker) => {
      worker.addEventListener('statechange', () => {
        // « installed » avec un contrôleur actif = une version précédente tourne : mise à jour disponible
        if (worker.state === 'installed' && navigator.serviceWorker.controller) pwa.updateReady = true
      })
    }
    if (registration.waiting && navigator.serviceWorker.controller) pwa.updateReady = true
    if (registration.installing) notify(registration.installing)
    registration.addEventListener('updatefound', () => registration.installing && notify(registration.installing))

    const check = () => registration.update().catch(() => {})
    setInterval(check, 60 * 60 * 1000)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check() })
  })
}
