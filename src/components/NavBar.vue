<template>
  <nav class="app-nav">
    <div class="container app-nav-inner">
      <RouterLink :to="brandTarget" class="brand">
        <span class="brand-mark"><AppIcon name="tree" :size="16" /></span>
        Arbres généalogiques
      </RouterLink>

      <div v-if="store.state.family && !onLogin" class="nav-links" aria-label="Navigation de la famille">
        <RouterLink class="nav-link" :to="`/famille/${store.state.family.id}/arbre`">
          <AppIcon name="users" :size="16" /> Arbre
        </RouterLink>
        <RouterLink class="nav-link" :to="`/famille/${store.state.family.id}/evenements`">
          <AppIcon name="calendar" :size="16" /> Événements
        </RouterLink>
        <RouterLink v-if="store.state.isAdmin" class="nav-link" :to="`/famille/${store.state.family.id}/admin`">
          <AppIcon name="chart" :size="16" /> Dashboard
        </RouterLink>
      </div>

      <div class="nav-spacer" />

      <span v-if="store.state.family && !onLogin" class="badge badge-neutral nav-family-badge" style="max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">
        {{ store.state.family.nom }}
      </span>

      <button v-if="pwa.canInstall" class="btn btn-ghost btn-sm" type="button" @click="installApp">
        <AppIcon name="plus" /> Installer
      </button>

      <template v-if="store.state.isAdmin">
        <RouterLink class="nav-link" to="/familles">
          <AppIcon name="home" :size="16" /> Familles
        </RouterLink>
        <button class="btn btn-ghost btn-sm" type="button" @click="onLogout">
          <AppIcon name="log-out" /> Déconnexion
        </button>
      </template>
    </div>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import AppIcon from './AppIcon.vue'
import { useAppStore } from '../stores/appStore'
import { pwa, installApp } from '../pwa'

const store = useAppStore()
const router = useRouter()
const route = useRoute()

const onLogin = computed(() => route.name === 'login')

const brandTarget = computed(() => {
  if (store.state.isAdmin) return '/familles'
  if (store.state.family) return `/famille/${store.state.family.id}/arbre`
  return '/'
})

async function onLogout() {
  await store.logout()
  router.push('/')
}
</script>
