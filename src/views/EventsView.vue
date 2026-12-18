<template>
  <div class="page">
    <div class="container">
      <header class="page-header">
        <div>
          <h1>Événements familiaux</h1>
          <p class="subtitle">Anniversaires de naissance et de décès de la famille {{ store.state.family?.nom }} pour une date donnée.</p>
        </div>
        <div class="field" style="margin: 0">
          <label for="event-date">Date consultée</label>
          <input id="event-date" v-model="date" class="input" type="date" />
        </div>
      </header>

      <div v-if="store.state.error" class="alert alert-danger" role="alert">{{ store.state.error }}</div>
      <TreeLoader v-if="store.state.loading && !persons.length" />

      <div v-else class="grid-cards" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr))">
        <section class="card">
          <h2 style="display: flex; align-items: center; gap: 8px">
            <AppIcon name="cake" :size="20" /> Anniversaires de naissance
          </h2>
          <p class="muted" style="font-size: 13px">Le {{ formatDate(date) }}</p>
          <ul v-if="events.births.length" class="event-list">
            <li v-for="e in events.births" :key="e.person.id">
              <span class="event-when tabular">{{ e.years }} an{{ e.years > 1 ? 's' : '' }}</span>
              <span>
                <button class="relation-link" type="button" @click="goto(e.person)">{{ fullName(e.person) }}</button>
                <span class="muted" style="display: block; font-size: 12px">
                  Né{{ e.person.genre === 'F' ? 'e' : '' }} le {{ formatDate(e.date) }}
                  <template v-if="!e.vivant"> · décédé{{ e.person.genre === 'F' ? 'e' : '' }}</template>
                </span>
              </span>
            </li>
          </ul>
          <p v-else class="empty-state">Aucun anniversaire de naissance à cette date.</p>
        </section>

        <section class="card">
          <h2 style="display: flex; align-items: center; gap: 8px">
            <AppIcon name="flower" :size="20" /> Anniversaires de décès
          </h2>
          <p class="muted" style="font-size: 13px">Le {{ formatDate(date) }}</p>
          <ul v-if="events.deaths.length" class="event-list">
            <li v-for="e in events.deaths" :key="e.person.id">
              <span class="event-when tabular">{{ e.years }} an{{ e.years > 1 ? 's' : '' }}</span>
              <span>
                <button class="relation-link" type="button" @click="goto(e.person)">{{ fullName(e.person) }}</button>
                <span class="muted" style="display: block; font-size: 12px">
                  Décédé{{ e.person.genre === 'F' ? 'e' : '' }} le {{ formatDate(e.date) }}
                </span>
              </span>
            </li>
          </ul>
          <p v-else class="empty-state">Aucun anniversaire de décès à cette date.</p>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import TreeLoader from '../components/TreeLoader.vue'
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import { useAppStore } from '../stores/appStore'
import { eventsForDate } from '../utils/genealogy'
import { fullName, formatDate, todayISO } from '../utils/format'

const store = useAppStore()
const route = useRoute()
const router = useRouter()

const date = ref(todayISO())
const persons = computed(() => store.persons.value)
const events = computed(() => eventsForDate(persons.value, date.value))

async function load() {
  await store.loadFamilies()
  await store.openFamily(route.params.fid)
}

onMounted(load)
watch(() => route.params.fid, load)

function goto(person) {
  router.push({ path: `/famille/${route.params.fid}/arbre`, query: { personne: person.id } })
}
</script>
