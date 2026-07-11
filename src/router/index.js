import { createRouter, createWebHistory } from 'vue-router'
import { useAppStore } from '../stores/appStore'
import LoginView from '../views/LoginView.vue'
import HomeView from '../views/HomeView.vue'
import TreeView from '../views/TreeView.vue'
import EventsView from '../views/EventsView.vue'
import DashboardView from '../views/DashboardView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'login', component: LoginView },
    { path: '/familles', name: 'families', component: HomeView, meta: { admin: true } },
    { path: '/famille/:fid/arbre', name: 'tree', component: TreeView },
    { path: '/famille/:fid/evenements', name: 'events', component: EventsView },
    { path: '/famille/:fid/admin', name: 'dashboard', component: DashboardView, meta: { admin: true } },
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ]
})

router.beforeEach((to) => {
  const store = useAppStore()
  if (to.meta.admin && !store.state.isAdmin) {
    return { name: 'login', query: { next: to.fullPath } }
  }
  if (to.name === 'login' && store.state.isAdmin) {
    return { name: 'families' }
  }
  return true
})

export default router
