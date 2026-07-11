<template>
  <aside class="card details-panel" aria-label="Détails de la personne">
    <div style="display: flex; align-items: center; gap: 14px; margin-bottom: 8px">
      <span class="person-avatar lg">
        <img v-if="person.photo" :src="person.photo" :alt="fullName(person)" />
        <template v-else>{{ initials(person) }}</template>
      </span>
      <div style="min-width: 0">
        <h2 style="margin: 0; font-size: 20px">{{ fullName(person) }}</h2>
        <span class="badge" :class="person.dateDeces ? 'badge-deceased' : ''">
          {{ person.dateDeces ? 'Décédé(e)' : 'Vivant(e)' }}
        </span>
        <span class="badge badge-neutral" style="margin-left: 6px">
          {{ person.genre === 'F' ? 'Femme' : 'Homme' }}
        </span>
      </div>
    </div>

    <div class="details-info">
      <AppIcon name="cake" />
      <span>
        {{ formatDate(person.dateNaissance) || 'Date de naissance inconnue' }}
        <span v-if="age !== null" class="muted"> · {{ person.dateDeces ? `${age} ans à son décès` : `${age} ans` }}</span>
      </span>
      <template v-if="person.dateDeces">
        <AppIcon name="flower" />
        <span>Décès : {{ formatDate(person.dateDeces) }}</span>
      </template>
      <template v-if="person.telephone">
        <AppIcon name="phone" />
        <span class="tabular">{{ person.telephone }}</span>
      </template>
      <template v-if="person.adresse">
        <AppIcon name="map-pin" />
        <span>{{ person.adresse }}</span>
      </template>
    </div>

    <template v-if="parents.length">
      <h3>Parents</h3>
      <ul class="relation-list">
        <li v-for="p in parents" :key="p.id">
          <button class="relation-link" type="button" @click="$emit('goto', p.id)">
            <AppIcon name="user" /> {{ fullName(p) }}
          </button>
        </li>
      </ul>
    </template>

    <template v-if="conjoints.length">
      <h3>{{ conjoints.length > 1 ? 'Conjoints' : 'Conjoint(e)' }}</h3>
      <ul class="relation-list">
        <li v-for="p in conjoints" :key="p.id">
          <button class="relation-link" type="button" @click="$emit('goto', p.id)">
            <AppIcon name="heart" /> {{ fullName(p) }}
          </button>
        </li>
      </ul>
    </template>

    <template v-if="children.length">
      <h3>Enfants</h3>
      <ul class="relation-list">
        <li v-for="p in children" :key="p.id">
          <button class="relation-link" type="button" @click="$emit('goto', p.id)">
            <AppIcon name="user" /> {{ fullName(p) }}
          </button>
        </li>
      </ul>
    </template>

    <h3>Affichage de l'arbre</h3>
    <div class="action-stack">
      <button class="btn btn-outline btn-sm" type="button" @click="$emit('recenter')">
        <AppIcon name="crosshair" /> Recentrer sur cette personne
      </button>
      <button class="btn btn-outline btn-sm" type="button" @click="$emit('filter', 'descendants')">
        <AppIcon name="arrow-down" /> Afficher ses descendants
      </button>
      <button class="btn btn-outline btn-sm" type="button" @click="$emit('filter', 'ancestors')">
        <AppIcon name="arrow-up" /> Afficher ses ancêtres
      </button>
      <button class="btn btn-outline btn-sm" type="button" @click="$emit('filter', 'branch')">
        <AppIcon name="git-branch" /> Afficher sa branche familiale
      </button>
    </div>

    <template v-if="isAdmin">
      <h3 style="margin-top: 16px">Administration</h3>
      <div class="action-stack">
        <button class="btn btn-primary btn-sm" type="button" @click="$emit('edit')">
          <AppIcon name="pencil" /> Modifier cette personne
        </button>
        <div class="action-row">
          <button class="btn btn-outline btn-sm" type="button" @click="$emit('add-child')">
            <AppIcon name="plus" /> Enfant
          </button>
          <button class="btn btn-outline btn-sm" type="button" @click="$emit('add-spouse')">
            <AppIcon name="plus" /> Conjoint(e)
          </button>
          <button class="btn btn-outline btn-sm" type="button" @click="$emit('add-parents')">
            <AppIcon name="plus" /> Parents
          </button>
        </div>
        <button class="btn btn-danger btn-sm" type="button" @click="$emit('remove')">
          <AppIcon name="trash" /> Supprimer
        </button>
      </div>
    </template>

    <button
      class="btn btn-ghost btn-sm"
      type="button"
      style="margin-top: 16px"
      @click="$emit('close')"
    >
      <AppIcon name="x" /> Fermer le panneau
    </button>
  </aside>
</template>

<script setup>
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { fullName, initials, formatDate } from '../utils/format'
import { indexById, childrenOf, parentsOf, ageOf } from '../utils/genealogy'

const props = defineProps({
  person: { type: Object, required: true },
  persons: { type: Array, required: true },
  isAdmin: { type: Boolean, default: false }
})

defineEmits(['goto', 'recenter', 'filter', 'edit', 'remove', 'add-child', 'add-spouse', 'add-parents', 'close'])

const byId = computed(() => indexById(props.persons))
const parents = computed(() => parentsOf(byId.value, props.person))
const conjoints = computed(() => (props.person.conjointIds || []).map((id) => byId.value.get(id)).filter(Boolean))
const children = computed(() =>
  childrenOf(props.persons, props.person.id).sort((a, b) => String(a.dateNaissance || '').localeCompare(String(b.dateNaissance || '')))
)
const age = computed(() => ageOf(props.person))
</script>
