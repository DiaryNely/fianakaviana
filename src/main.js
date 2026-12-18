import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import router from './router'
import { useAppStore } from './stores/appStore'
import { api, getToken, setUnauthorizedHandler } from './services/api'
import { registerServiceWorker } from './pwa'

const store = useAppStore()

// Session expirée ou invalide : retour en lecture seule, et à la connexion sur les pages admin.
setUnauthorizedHandler(() => {
  store.expireSession()
  const route = router.currentRoute.value
  if (route.meta.admin) router.push({ name: 'login', query: { next: route.fullPath, expired: '1' } })
})

// Un jeton conservé dans sessionStorage peut avoir expiré : on le vérifie au démarrage.
if (getToken()) api.session().catch(() => {})

createApp(App).use(router).mount('#app')
registerServiceWorker()
