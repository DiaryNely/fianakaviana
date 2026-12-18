<template>
  <div class="page">
    <div class="container">
      <header class="page-header">
        <div>
          <h1>Dashboard {{ store.state.family?.nom }}</h1>
          <p class="subtitle">Statistiques calculées en direct à partir des données JSON de la famille.</p>
        </div>
        <div class="field" style="margin: 0">
          <label for="dash-family">Famille</label>
          <select id="dash-family" class="select" :value="route.params.fid" @change="switchFamily($event.target.value)">
            <option v-for="f in store.state.families" :key="f.id" :value="f.id">{{ f.nom }}</option>
          </select>
        </div>
      </header>

      <div v-if="store.state.error" class="alert alert-danger" role="alert">{{ store.state.error }}</div>
      <TreeLoader v-if="store.state.loading && !persons.length" />

      <template v-else>
        <div class="stat-grid" style="margin-bottom: 24px">
          <div v-for="s in tiles" :key="s.label" class="card stat-tile">
            <span class="stat-tile-icon"><AppIcon :name="s.icon" :size="22" /></span>
            <span>
              <span class="stat-tile-value tabular">{{ s.value }}</span>
              <span class="stat-tile-label" style="display: block">{{ s.label }}</span>
            </span>
          </div>
        </div>

        <div class="grid-cards" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr))">
          <section class="card">
            <h2 style="display: flex; align-items: center; gap: 8px">
              <AppIcon name="calendar" :size="20" /> Événements du jour
            </h2>
            <ul v-if="todayEvents.length" class="event-list">
              <li v-for="e in todayEvents" :key="e.key">
                <span class="event-when">{{ e.tag }}</span>
                <span>
                  {{ fullName(e.person) }}
                  <span class="muted" style="display: block; font-size: 12px">{{ e.detail }}</span>
                </span>
              </li>
            </ul>
            <p v-else class="empty-state">Aucun événement aujourd'hui.</p>
          </section>

          <section class="card">
            <h2 style="display: flex; align-items: center; gap: 8px">
              <AppIcon name="cake" :size="20" /> Anniversaires à venir (30 jours)
            </h2>
            <ul v-if="upcomingBirths.length" class="event-list">
              <li v-for="e in upcomingBirths" :key="e.person.id">
                <span class="event-when tabular">{{ e.inDays === 0 ? "Aujourd'hui" : `J+${e.inDays}` }}</span>
                <span>
                  {{ fullName(e.person) }}, {{ e.years }} ans
                  <span class="muted" style="display: block; font-size: 12px">{{ formatDateShort(e.when.toISOString().slice(0, 10)) }}</span>
                </span>
              </li>
            </ul>
            <p v-else class="empty-state">Aucun anniversaire dans les 30 prochains jours.</p>
          </section>

          <section class="card">
            <h2 style="display: flex; align-items: center; gap: 8px">
              <AppIcon name="flower" :size="20" /> Anniversaires de décès à venir (30 jours)
            </h2>
            <ul v-if="upcomingDeaths.length" class="event-list">
              <li v-for="e in upcomingDeaths" :key="e.person.id">
                <span class="event-when tabular">{{ e.inDays === 0 ? "Aujourd'hui" : `J+${e.inDays}` }}</span>
                <span>
                  {{ fullName(e.person) }}, {{ e.years }} an{{ e.years > 1 ? 's' : '' }}
                  <span class="muted" style="display: block; font-size: 12px">{{ formatDateShort(e.when.toISOString().slice(0, 10)) }}</span>
                </span>
              </li>
            </ul>
            <p v-else class="empty-state">Aucun anniversaire de décès dans les 30 prochains jours.</p>
          </section>

          <section class="card">
            <h2 style="display: flex; align-items: center; gap: 8px">
              <AppIcon name="info" :size="20" /> Repères
            </h2>
            <ul class="event-list">
              <li>
                <span class="event-when">Doyen(ne)</span>
                <span>
                  {{ stats.doyen ? `${fullName(stats.doyen)} (${ageOf(stats.doyen)} ans)` : 'Aucun' }}
                </span>
              </li>
              <li>
                <span class="event-when">Âge moyen</span>
                <span>{{ stats.ageMoyen !== null ? `${stats.ageMoyen} ans (personnes vivantes)` : 'Non calculable' }}</span>
              </li>
              <li>
                <span class="event-when">Couples</span>
                <span>{{ stats.relations.couples }} union{{ stats.relations.couples > 1 ? 's' : '' }}</span>
              </li>
              <li>
                <span class="event-when">Filiations</span>
                <span>{{ stats.relations.parentLinks }} lien{{ stats.relations.parentLinks > 1 ? 's' : '' }} parent-enfant</span>
              </li>
            </ul>
          </section>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import TreeLoader from '../components/TreeLoader.vue'
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import { useAppStore } from '../stores/appStore'
import { familyStats, eventsForDate, upcomingEvents, ageOf } from '../utils/genealogy'
import { fullName, formatDateShort, todayISO } from '../utils/format'

const store = useAppStore()
const route = useRoute()
const router = useRouter()

const persons = computed(() => store.persons.value)
const stats = computed(() => familyStats(persons.value))

const tiles = computed(() => [
  { icon: 'users', label: 'Personnes', value: stats.value.total },
  { icon: 'heart', label: 'Vivantes', value: stats.value.vivants },
  { icon: 'flower', label: 'Décédées', value: stats.value.decedes },
  { icon: 'user', label: 'Hommes', value: stats.value.hommes },
  { icon: 'user', label: 'Femmes', value: stats.value.femmes },
  { icon: 'tree', label: 'Générations', value: stats.value.generations },
  { icon: 'git-branch', label: 'Relations familiales', value: stats.value.relations.total }
])

const todayEvents = computed(() => {
  const { births, deaths } = eventsForDate(persons.value, todayISO())
  return [
    ...births.map((e) => ({
      key: `b-${e.person.id}`,
      tag: 'Naissance',
      person: e.person,
      detail: e.vivant ? `Fête ses ${e.years} ans aujourd'hui` : `Aurait eu ${e.years} ans aujourd'hui`
    })),
    ...deaths.map((e) => ({
      key: `d-${e.person.id}`,
      tag: 'Décès',
      person: e.person,
      detail: `Disparu${e.person.genre === 'F' ? 'e' : ''} il y a ${e.years} an${e.years > 1 ? 's' : ''}`
    }))
  ]
})

const upcomingBirths = computed(() => upcomingEvents(persons.value, 'dateNaissance'))
const upcomingDeaths = computed(() => upcomingEvents(persons.value, 'dateDeces'))

async function load() {
  await store.loadFamilies()
  await store.openFamily(route.params.fid)
}

onMounted(load)
watch(() => route.params.fid, load)

function switchFamily(fid) {
  router.push(`/famille/${fid}/admin`)
}
</script>
