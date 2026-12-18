<template>
  <div class="tree-loader" role="status" :aria-label="label">
    <svg viewBox="0 0 64 64" width="56" height="56" fill="none" aria-hidden="true">
      <g class="tl-lines" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
        <path pathLength="1" d="M32 21V27Q32 32 27 32H23Q18 32 18 37V43" />
        <path pathLength="1" d="M32 27Q32 32 37 32H41Q46 32 46 37V43" />
      </g>
      <rect class="tl-node tl-n1" x="25" y="11" width="14" height="10" rx="3" />
      <rect class="tl-node tl-n2" x="11" y="43" width="14" height="10" rx="3" />
      <rect class="tl-node tl-n3" x="39" y="43" width="14" height="10" rx="3" />
    </svg>
    <span v-if="text" class="tree-loader-text">{{ text }}</span>
  </div>
</template>

<script setup>
defineProps({
  label: { type: String, default: 'Chargement' },
  text: { type: String, default: '' }
})
</script>
