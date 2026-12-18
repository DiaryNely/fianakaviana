<template>
  <div class="page">
    <div class="container" style="max-width: 1500px">
      <header class="page-header">
        <div>
          <h1>{{ store.state.family?.nom || 'Arbre généalogique' }}</h1>
          <p class="subtitle">
            {{ persons.length }} membre{{ persons.length > 1 ? 's' : '' }} ·
            {{ filterLabel }}
          </p>
        </div>
      </header>

      <div class="print-header">
        <h1>{{ store.state.family?.nom }}</h1>
        <p class="muted">{{ filterLabel }}, imprimé le {{ formatDate(todayISO()) }}</p>
      </div>

      <div v-if="store.state.error" class="alert alert-danger" role="alert">{{ store.state.error }}</div>

      <div class="tree-toolbar">
        <SearchBar :persons="persons" @select="onSearchSelect" />

        <span v-if="filterMode !== 'full' && focusPerson" class="filter-chip">
          <AppIcon :name="filterIcon" :size="14" />
          {{ filterLabel }}
          <button type="button" aria-label="Revenir à l'arbre complet" @click="resetFilter">
            <AppIcon name="x" :size="14" />
          </button>
        </span>

        <div class="nav-spacer" />

        <button class="btn btn-outline btn-sm" type="button" :disabled="filterMode === 'full'" @click="resetFilter">
          <AppIcon name="rotate-ccw" /> Arbre complet
        </button>
        <button class="btn btn-outline btn-sm" type="button" @click="printTree">
          <AppIcon name="printer" /> Imprimer
        </button>
        <button v-if="store.state.isAdmin" class="btn btn-accent btn-sm" type="button" @click="openCreate()">
          <AppIcon name="plus" /> Ajouter une personne
        </button>
      </div>

      <div class="tree-layout">
        <div class="tree-main">
          <TreeLoader v-if="store.state.loading && !persons.length" />
          <TreeCanvas
            v-else
            ref="canvas"
            :persons="persons"
            :mode="filterMode"
            :focus-id="focusId"
            :selected-id="selectedId"
            @select="selectPerson"
          />
        </div>

        <PersonDetails
          v-if="selectedPerson"
          :person="selectedPerson"
          :persons="persons"
          :is-admin="store.state.isAdmin"
          @goto="gotoPerson"
          @recenter="recenter"
          @filter="applyFilter"
          @edit="openEdit(selectedPerson)"
          @remove="deleting = selectedPerson"
          @add-child="openAddChild"
          @add-spouse="openAddSpouse"
          @add-parents="openEdit(selectedPerson)"
          @close="selectedId = null"
        />
      </div>
    </div>

    <PersonForm
      :open="formOpen"
      :persons="persons"
      :person="editingPerson"
      :presets="formPresets"
      :saving="saving"
      :error="formError"
      @save="onSave"
      @close="formOpen = false"
    />

    <AppModal :open="Boolean(deleting)" title="Supprimer une personne" @close="deleting = null">
      <p>
        Supprimer définitivement <strong>{{ fullName(deleting) }}</strong> de l'arbre ?
        Ses relations (parents, conjoints, enfants) seront détachées.
      </p>
      <template #footer>
        <button class="btn btn-outline" type="button" @click="deleting = null">Annuler</button>
        <button class="btn btn-danger" type="button" :disabled="saving" @click="doDelete">
          <AppIcon name="trash" /> Supprimer
        </button>
      </template>
    </AppModal>
  </div>
</template>

<script setup>
import TreeLoader from '../components/TreeLoader.vue'
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import AppModal from '../components/AppModal.vue'
import TreeCanvas from '../components/TreeCanvas.vue'
import SearchBar from '../components/SearchBar.vue'
import PersonDetails from '../components/PersonDetails.vue'
import PersonForm from '../components/PersonForm.vue'
import { useAppStore } from '../stores/appStore'
import { fullName, formatDate, todayISO } from '../utils/format'
import { indexById, visibleSetFor } from '../utils/genealogy'

const store = useAppStore()
const route = useRoute()

const canvas = ref(null)
const selectedId = ref(null)
const filterMode = ref('full')
const focusId = ref(null)

const formOpen = ref(false)
const editingPerson = ref(null)
const formPresets = ref({})
const formError = ref('')
const saving = ref(false)
const deleting = ref(null)

const persons = computed(() => store.persons.value)
const byId = computed(() => indexById(persons.value))
const selectedPerson = computed(() => (selectedId.value ? byId.value.get(selectedId.value) : null))
const focusPerson = computed(() => (focusId.value ? byId.value.get(focusId.value) : null))

const FILTER_LABELS = {
  full: 'Arbre complet',
  descendants: 'Descendants de',
  ancestors: 'Ancêtres de',
  branch: 'Branche familiale de'
}

const filterLabel = computed(() =>
  filterMode.value === 'full' || !focusPerson.value
    ? 'Arbre complet'
    : `${FILTER_LABELS[filterMode.value]} ${fullName(focusPerson.value)}`
)

const filterIcon = computed(
  () => ({ descendants: 'arrow-down', ancestors: 'arrow-up', branch: 'git-branch' }[filterMode.value] || 'tree')
)

async function load() {
  await store.loadFamilies()
  await store.openFamily(route.params.fid)
  const deepLink = route.query.personne
  if (deepLink && persons.value.some((p) => p.id === deepLink)) {
    selectedId.value = deepLink
    requestAnimationFrame(() => canvas.value?.centerOn(deepLink, 1))
  }
}

onMounted(load)
watch(() => route.params.fid, () => {
  selectedId.value = null
  resetFilter()
  load()
})

function selectPerson(id) {
  selectedId.value = id
}

function gotoPerson(id) {
  selectedId.value = id
  canvas.value?.centerOn(id)
}

function recenter() {
  if (selectedId.value) canvas.value?.centerOn(selectedId.value, 1)
}

function applyFilter(mode) {
  if (!selectedId.value) return
  filterMode.value = mode
  focusId.value = selectedId.value
  requestAnimationFrame(() => canvas.value?.fit())
}

function resetFilter() {
  filterMode.value = 'full'
  focusId.value = null
}

function onSearchSelect(id) {
  selectedId.value = id
  const visible = visibleSetFor(persons.value, filterMode.value, focusId.value)
  if (!visible.has(id)) resetFilter()
  requestAnimationFrame(() => canvas.value?.centerOn(id, 1))
}

function printTree() {
  canvas.value?.printTree()
}

/* --- administration ------------------------------------------------ */

function openCreate(presets = {}) {
  editingPerson.value = null
  formPresets.value = presets
  formError.value = ''
  formOpen.value = true
}

function openEdit(person) {
  editingPerson.value = person
  formPresets.value = {}
  formError.value = ''
  formOpen.value = true
}

function openAddChild() {
  const p = selectedPerson.value
  const presets = { nom: p.nom }
  presets[p.genre === 'F' ? 'mereId' : 'pereId'] = p.id
  if (p.conjointIds?.length === 1) {
    const spouse = byId.value.get(p.conjointIds[0])
    if (spouse) presets[spouse.genre === 'F' ? 'mereId' : 'pereId'] = spouse.id
  }
  openCreate(presets)
}

function openAddSpouse() {
  const p = selectedPerson.value
  openCreate({ conjointIds: [p.id], genre: p.genre === 'M' ? 'F' : 'M' })
}

async function onSave(payload, pid) {
  saving.value = true
  formError.value = ''
  try {
    const saved = await store.savePerson(payload, pid)
    formOpen.value = false
    selectedId.value = saved.id
  } catch (e) {
    formError.value = e.message
  } finally {
    saving.value = false
  }
}

async function doDelete() {
  saving.value = true
  try {
    const pid = deleting.value.id
    await store.removePerson(pid)
    if (selectedId.value === pid) selectedId.value = null
    if (focusId.value === pid) resetFilter()
    deleting.value = null
  } catch (e) {
    store.state.error = e.message
  } finally {
    saving.value = false
  }
}
</script>
