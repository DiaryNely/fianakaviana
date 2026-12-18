<template>
  <div class="page">
    <div class="container">
      <header class="page-header">
        <div>
          <h1>Familles</h1>
          <p class="subtitle">Gérez les arbres et transmettez à chaque famille le lien de consultation de son arbre.</p>
        </div>
        <button class="btn btn-accent" type="button" @click="openCreate">
          <AppIcon name="plus" /> Nouvelle famille
        </button>
      </header>

      <div v-if="store.state.error" class="alert alert-danger" role="alert">{{ store.state.error }}</div>
      <TreeLoader v-if="store.state.loading && !store.state.families.length" />

      <div class="grid-cards">
        <article v-for="f in store.state.families" :key="f.id" class="card card-hover">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px">
            <h2 style="margin: 0">{{ f.nom }}</h2>
            <span class="badge badge-neutral">
              <AppIcon name="users" :size="13" /> {{ f.membersCount }}
            </span>
          </div>
          <p class="muted" style="font-size: 13.5px; min-height: 40px; margin: 6px 0 14px">
            {{ f.description || 'Aucune description.' }}
          </p>
          <div class="action-row">
            <RouterLink class="btn btn-primary btn-sm" :to="`/famille/${f.id}/arbre`">
              <AppIcon name="tree" /> Ouvrir l'arbre
            </RouterLink>
            <RouterLink class="btn btn-outline btn-sm" :to="`/famille/${f.id}/admin`">
              <AppIcon name="chart" /> Dashboard
            </RouterLink>
            <button class="btn btn-outline btn-sm" type="button" @click="copyLink(f)">
              <AppIcon :name="copiedId === f.id ? 'check' : 'link'" />
              {{ copiedId === f.id ? 'Lien copié' : 'Copier le lien' }}
            </button>
          </div>
          <div class="action-row" style="margin-top: 8px">
            <button class="btn btn-ghost btn-sm" type="button" @click="openEdit(f)">
              <AppIcon name="pencil" /> Modifier
            </button>
            <button class="btn btn-ghost btn-sm" type="button" style="color: var(--color-destructive)" @click="deleting = f">
              <AppIcon name="trash" /> Supprimer
            </button>
          </div>
        </article>
      </div>

      <p v-if="!store.state.loading && !store.state.families.length" class="empty-state">
        Aucune famille enregistrée pour le moment.
      </p>
    </div>

    <AppModal :open="formOpen" :title="editing ? 'Modifier la famille' : 'Nouvelle famille'" @close="formOpen = false">
      <form id="family-form" @submit.prevent="submit">
        <div v-if="formError" class="alert alert-danger" role="alert">{{ formError }}</div>
        <div class="field">
          <label for="fam-nom">Nom de la famille <span class="required">*</span></label>
          <input id="fam-nom" v-model="famNom" class="input" type="text" required />
        </div>
        <div class="field">
          <label for="fam-desc">Description</label>
          <textarea id="fam-desc" v-model="famDesc" class="input" rows="3" />
        </div>
      </form>
      <template #footer>
        <button class="btn btn-outline" type="button" @click="formOpen = false">Annuler</button>
        <button class="btn btn-primary" type="submit" form="family-form" :disabled="saving">
          {{ saving ? 'Enregistrement en cours' : 'Enregistrer' }}
        </button>
      </template>
    </AppModal>

    <AppModal :open="Boolean(deleting)" title="Supprimer la famille" @close="deleting = null">
      <p>
        Supprimer définitivement <strong>{{ deleting?.nom }}</strong> et ses
        <strong>{{ deleting?.membersCount }}</strong> membres ? Cette action est irréversible.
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
import { ref, onMounted } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import AppModal from '../components/AppModal.vue'
import { useAppStore } from '../stores/appStore'

const store = useAppStore()

const formOpen = ref(false)
const editing = ref(null)
const famNom = ref('')
const famDesc = ref('')
const formError = ref('')
const saving = ref(false)
const deleting = ref(null)
const copiedId = ref(null)
let copyTimer = null

onMounted(() => store.loadFamilies())

async function copyLink(f) {
  const url = `${window.location.origin}/famille/${f.id}/arbre`
  try {
    await navigator.clipboard.writeText(url)
  } catch {
    window.prompt('Copiez le lien de consultation :', url)
  }
  copiedId.value = f.id
  window.clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => { copiedId.value = null }, 2200)
}

function openCreate() {
  editing.value = null
  famNom.value = ''
  famDesc.value = ''
  formError.value = ''
  formOpen.value = true
}

function openEdit(f) {
  editing.value = f
  famNom.value = f.nom
  famDesc.value = f.description || ''
  formError.value = ''
  formOpen.value = true
}

async function submit() {
  saving.value = true
  formError.value = ''
  try {
    await store.saveFamily({ nom: famNom.value, description: famDesc.value }, editing.value?.id || null)
    formOpen.value = false
  } catch (e) {
    formError.value = e.message
  } finally {
    saving.value = false
  }
}

async function doDelete() {
  saving.value = true
  try {
    await store.removeFamily(deleting.value.id)
    deleting.value = null
  } catch (e) {
    store.state.error = e.message
  } finally {
    saving.value = false
  }
}
</script>
