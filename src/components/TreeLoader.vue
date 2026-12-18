<template>
  <div class="tree-loader" role="status" :aria-label="label">
    <svg viewBox="0 0 64 64" width="56" height="56" fill="none" aria-hidden="true">
      <g transform="translate(0 3.5)">
        <g class="tl-lines" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path pathLength="1" d="M32 24V28Q32 31 29 31H19Q16 31 16 33V34" />
          <path pathLength="1" d="M32 28Q32 31 35 31H45Q48 31 48 33V34" />
        </g>
        <g class="tl-node tl-n1"><circle cx="32" cy="11" r="3.8"/><path d="M25 21.5A7 6 0 0 1 39 21.5Z"/></g>
        <g class="tl-node tl-n2"><circle cx="16" cy="40" r="3.8"/><path d="M9 50.5A7 6 0 0 1 23 50.5Z"/></g>
        <g class="tl-node tl-n3"><circle cx="48" cy="40" r="3.8"/><path d="M41 50.5A7 6 0 0 1 55 50.5Z"/></g>
      </g>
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
