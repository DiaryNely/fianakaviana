<template>
  <div class="picker">
    <div v-if="selectedPersons.length" class="picker-chips">
      <span v-for="p in selectedPersons" :key="p.id" class="picker-chip">
        <span class="person-avatar" style="width: 24px; height: 24px; font-size: 10px">
          <img v-if="p.photo" :src="p.photo" alt="" />
          <template v-else>{{ initials(p) }}</template>
        </span>
        {{ fullName(p) }}
        <button type="button" :aria-label="`Retirer ${fullName(p)}`" @click="remove(p.id)">
          <AppIcon name="x" :size="13" />
        </button>
      </span>
    </div>

    <div v-if="multiple || !selectedPersons.length" class="search-box" style="max-width: none">
      <AppIcon name="search" :size="16" />
      <input
        :id="inputId"
        ref="input"
        v-model="query"
        class="input"
        type="text"
        :placeholder="placeholder"
        role="combobox"
        :aria-expanded="open"
        autocomplete="off"
        @focus="open = true"
        @blur="onBlur"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="choose(active)"
        @keydown.esc="open = false"
      />
      <div v-if="open" class="search-results" role="listbox">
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
          <span class="person-avatar" style="width: 30px; height: 30px; font-size: 11px">
            <img v-if="p.photo" :src="p.photo" alt="" />
            <template v-else>{{ initials(p) }}</template>
          </span>
          <span>
            {{ fullName(p) }}
            <span class="muted tabular" style="display: block; font-size: 12px">{{ lifespan(p) }}</span>
          </span>
        </button>
        <p v-if="!results.length" class="empty-state" style="padding: 12px">Aucune personne ne correspond.</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { foldText } from '../utils/genealogy'
import { fullName, initials, lifespan } from '../utils/format'

const props = defineProps({
  modelValue: { type: [String, Array], default: null },
  persons: { type: Array, required: true },
  multiple: { type: Boolean, default: false },
  placeholder: { type: String, default: 'Rechercher une personne…' },
  inputId: { type: String, default: undefined }
})

const emit = defineEmits(['update:modelValue'])

const query = ref('')
const open = ref(false)
const active = ref(0)
const input = ref(null)

const selectedIds = computed(() =>
  props.multiple ? props.modelValue || [] : props.modelValue ? [props.modelValue] : []
)

const selectedPersons = computed(() =>
  selectedIds.value.map((id) => props.persons.find((p) => p.id === id)).filter(Boolean)
)

const results = computed(() => {
  const q = foldText(query.value).trim()
  return props.persons
    .filter((p) => !selectedIds.value.includes(p.id))
    .filter((p) => !q || foldText(`${p.prenom} ${p.nom}`).includes(q) || foldText(`${p.nom} ${p.prenom}`).includes(q))
    .slice(0, 30)
})

watch(results, () => { active.value = 0 })

function move(delta) {
  if (!results.value.length) return
  open.value = true
  active.value = (active.value + delta + results.value.length) % results.value.length
}

function choose(i) {
  const p = results.value[i]
  if (!p) return
  emit('update:modelValue', props.multiple ? [...selectedIds.value, p.id] : p.id)
  query.value = ''
  if (!props.multiple) open.value = false
}

function remove(id) {
  emit('update:modelValue', props.multiple ? selectedIds.value.filter((x) => x !== id) : null)
}

function onBlur() {
  window.setTimeout(() => { open.value = false }, 120)
}
</script>
