<template>
  <AppModal :open="open" wide :title="person ? `Modifier ${fullName(person)}` : 'Ajouter une personne'" @close="$emit('close')">
    <form id="person-form" @submit.prevent="submit">
      <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>

      <div class="form-section">
        <h3 class="form-section-title"><AppIcon name="user" :size="15" /> Identité</h3>

        <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 16px">
          <img v-if="form.photo" :src="form.photo" alt="Photo choisie" class="photo-preview" />
          <span v-else class="person-avatar lg">{{ initialsPreview }}</span>
          <div>
            <label class="btn btn-outline btn-sm" style="cursor: pointer">
              <AppIcon name="camera" /> {{ form.photo ? 'Changer la photo' : 'Ajouter une photo' }}
              <input type="file" accept="image/*" style="display: none" @change="onPhoto" />
            </label>
            <button v-if="form.photo" class="btn btn-ghost btn-sm" type="button" style="margin-left: 6px" @click="form.photo = null">
              Retirer
            </button>
          </div>
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="pf-prenom">Prénom <span class="required">*</span></label>
            <input id="pf-prenom" v-model="form.prenom" class="input" type="text" required />
          </div>
          <div class="field">
            <label for="pf-nom">Nom <span class="required">*</span></label>
            <input id="pf-nom" v-model="form.nom" class="input" type="text" required />
          </div>
          <div class="field">
            <label for="pf-genre">Genre</label>
            <select id="pf-genre" v-model="form.genre" class="select">
              <option value="M">Homme</option>
              <option value="F">Femme</option>
            </select>
          </div>
          <div class="field">
            <label for="pf-naissance">Date de naissance</label>
            <input id="pf-naissance" v-model="form.dateNaissance" class="input" type="date" />
          </div>
          <div class="field">
            <label for="pf-deces">Date de décès</label>
            <input id="pf-deces" v-model="form.dateDeces" class="input" type="date" />
            <span class="field-hint">Laisser vide si la personne est vivante.</span>
          </div>
        </div>
      </div>

      <div class="form-section">
        <h3 class="form-section-title"><AppIcon name="map-pin" :size="15" /> Coordonnées</h3>
        <div class="form-grid">
          <div class="field">
            <label for="pf-tel">Téléphone</label>
            <input id="pf-tel" v-model="form.telephone" class="input" type="tel" autocomplete="tel" />
          </div>
          <div class="field">
            <label for="pf-adresse">Adresse</label>
            <input id="pf-adresse" v-model="form.adresse" class="input" type="text" autocomplete="street-address" />
          </div>
        </div>
      </div>

      <div class="form-section">
        <h3 class="form-section-title"><AppIcon name="git-branch" :size="15" /> Relations familiales</h3>

        <div class="form-grid">
          <div class="field">
            <label for="pf-pere">Père</label>
            <PersonPicker
              v-model="form.pereId"
              input-id="pf-pere"
              :persons="peres"
              placeholder="Rechercher le père…"
            />
          </div>
          <div class="field">
            <label for="pf-mere">Mère</label>
            <PersonPicker
              v-model="form.mereId"
              input-id="pf-mere"
              :persons="meres"
              placeholder="Rechercher la mère…"
            />
          </div>
        </div>

        <div class="field">
          <label for="pf-conjoints">Conjoint(s)</label>
          <PersonPicker
            v-model="form.conjointIds"
            input-id="pf-conjoints"
            :persons="autres"
            multiple
            placeholder="Ajouter un(e) conjoint(e)…"
          />
        </div>

        <div class="field">
          <label for="pf-enfants">Enfants</label>
          <PersonPicker
            v-model="form.childrenIds"
            input-id="pf-enfants"
            :persons="autres"
            multiple
            placeholder="Ajouter un enfant…"
          />
          <span class="field-hint">
            Les personnes ajoutées auront cette personne comme {{ form.genre === 'F' ? 'mère' : 'père' }}.
          </span>
        </div>
      </div>
    </form>

    <template #footer>
      <button class="btn btn-outline" type="button" @click="$emit('close')">Annuler</button>
      <button class="btn btn-primary" type="submit" form="person-form" :disabled="saving">
        {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
      </button>
    </template>
  </AppModal>
</template>

<script setup>
import { reactive, ref, computed, watch } from 'vue'
import AppModal from './AppModal.vue'
import AppIcon from './AppIcon.vue'
import PersonPicker from './PersonPicker.vue'
import { fullName } from '../utils/format'
import { childrenOf } from '../utils/genealogy'

const props = defineProps({
  open: { type: Boolean, default: false },
  persons: { type: Array, required: true },
  person: { type: Object, default: null },
  presets: { type: Object, default: () => ({}) },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' }
})

const emit = defineEmits(['save', 'close'])

const emptyForm = () => ({
  prenom: '',
  nom: '',
  genre: 'M',
  photo: null,
  dateNaissance: '',
  dateDeces: '',
  telephone: '',
  adresse: '',
  pereId: null,
  mereId: null,
  conjointIds: [],
  childrenIds: []
})

const form = reactive(emptyForm())
const localError = ref('')
const error = computed(() => localError.value || props.error)

watch(
  () => [props.open, props.person, props.presets],
  () => {
    if (!props.open) return
    localError.value = ''
    Object.assign(form, emptyForm())
    if (props.person) {
      const { id, ...rest } = props.person
      Object.assign(form, {
        ...rest,
        dateNaissance: rest.dateNaissance || '',
        dateDeces: rest.dateDeces || '',
        conjointIds: [...(rest.conjointIds || [])],
        childrenIds: childrenOf(props.persons, id).map((c) => c.id)
      })
    }
    Object.assign(form, props.presets || {})
  },
  { immediate: true }
)

const autres = computed(() => props.persons.filter((p) => p.id !== props.person?.id))
const peres = computed(() => autres.value.filter((p) => p.genre === 'M'))
const meres = computed(() => autres.value.filter((p) => p.genre === 'F'))
const initialsPreview = computed(() => `${(form.prenom || '?')[0]}${(form.nom || '?')[0]}`.toUpperCase())

function onPhoto(e) {
  const file = e.target.files?.[0]
  if (!file) return
  const img = new Image()
  const url = URL.createObjectURL(file)
  img.onload = () => {
    const max = 256
    const ratio = Math.min(1, max / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * ratio)
    canvas.height = Math.round(img.height * ratio)
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    form.photo = canvas.toDataURL('image/jpeg', 0.85)
    URL.revokeObjectURL(url)
  }
  img.src = url
  e.target.value = ''
}

function submit() {
  localError.value = ''
  if (!form.prenom.trim() || !form.nom.trim()) {
    localError.value = 'Le prénom et le nom sont obligatoires.'
    return
  }
  if (form.dateNaissance && form.dateDeces && form.dateDeces < form.dateNaissance) {
    localError.value = 'La date de décès ne peut pas précéder la date de naissance.'
    return
  }
  emit('save', {
    ...form,
    dateNaissance: form.dateNaissance || null,
    dateDeces: form.dateDeces || null
  }, props.person?.id || null)
}
</script>
