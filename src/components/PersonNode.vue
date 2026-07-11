<template>
  <button
    class="person-card"
    :class="[`genre-${person.genre}`, { selected, deceased: Boolean(person.dateDeces) }]"
    :style="{ left: `${x}px`, top: `${y}px` }"
    type="button"
    :aria-label="`Voir ${fullName(person)}`"
    @click="$emit('select', person.id)"
  >
    <span class="person-photo">
      <img v-if="person.photo" :src="person.photo" :alt="''" />
      <template v-else>{{ initials(person) }}</template>
    </span>
    <span class="person-card-body">
      <span class="person-card-name">
        {{ fullName(person) }}
        <span v-if="person.dateDeces" class="person-card-dagger" aria-label="Décédé(e)">†</span>
      </span>
      <span class="person-card-row">
        <AppIcon name="cake" :size="12" />
        <span class="row-value">{{ formatDateCompact(person.dateNaissance) || '-' }}</span>
      </span>
      <span v-if="person.dateDeces" class="person-card-row">
        <AppIcon name="flower" :size="12" />
        <span class="row-value">{{ formatDateCompact(person.dateDeces) }}</span>
      </span>
      <span v-else class="person-card-row">
        <AppIcon name="user" :size="12" />
        <span class="row-value">{{ age !== null ? `${age} ans` : '-' }}</span>
      </span>
    </span>
  </button>
</template>

<script setup>
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { fullName, initials, formatDateCompact } from '../utils/format'
import { ageOf } from '../utils/genealogy'

const props = defineProps({
  person: { type: Object, required: true },
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  selected: { type: Boolean, default: false }
})

defineEmits(['select'])

const age = computed(() => ageOf(props.person))
</script>
