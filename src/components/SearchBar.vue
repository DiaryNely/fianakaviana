<template>
  <div class="search-box" role="search">
    <AppIcon name="search" />
    <input
      v-model="query"
      class="input"
      type="search"
      placeholder="Rechercher une personne…"
      aria-label="Rechercher une personne par nom ou prénom"
      @focus="open = true"
      @blur="onBlur"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter.prevent="choose(active)"
      @keydown.esc="open = false"
    />
    <div v-if="open && results.length" class="search-results" role="listbox">
      <button
        v-for="(p, i) in results"
        :key="p.id"
        class="search-result"
        :class="{ active: i === active }"
        type="button"
        role="option"
        :aria-selected="i === active"
        @mousedown.prevent="choose(i)"
        @mousemove="active = i"
      >
        <span class="person-avatar" style="width: 32px; height: 32px; font-size: 12px">
          <img v-if="p.photo" :src="p.photo" :alt="''" />
          <template v-else>{{ initials(p) }}</template>
        </span>
        <span>
          {{ fullName(p) }}
          <span class="muted tabular" style="font-size: 12px; display: block">{{ lifespan(p) }}</span>
        </span>
      </button>
    </div>
    <div v-else-if="open && query.trim() && !results.length" class="search-results">
      <p class="empty-state" style="padding: 14px">Aucune personne trouvée.</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { searchPersons } from '../utils/genealogy'
import { fullName, initials, lifespan } from '../utils/format'

const props = defineProps({
  persons: { type: Array, required: true }
})

const emit = defineEmits(['select'])

const query = ref('')
const open = ref(false)
const active = ref(0)

const results = computed(() => searchPersons(props.persons, query.value))

watch(results, () => { active.value = 0 })

function move(delta) {
  if (!results.value.length) return
  open.value = true
  active.value = (active.value + delta + results.value.length) % results.value.length
}

function choose(i) {
  const p = results.value[i]
  if (!p) return
  emit('select', p.id)
  query.value = ''
  open.value = false
}

function onBlur() {
  window.setTimeout(() => { open.value = false }, 120)
}
</script>
