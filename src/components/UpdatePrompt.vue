<template>
  <div v-if="visible" class="update-prompt" role="alertdialog" aria-labelledby="update-title" aria-live="polite">
    <div class="update-prompt-text">
      <strong id="update-title">Nouvelle version disponible</strong>
      Mettez à jour pour profiter des dernières améliorations.
    </div>
    <div class="update-prompt-actions">
      <button class="btn btn-ghost btn-sm" type="button" @click="dismissed = true">Plus tard</button>
      <button class="btn btn-primary btn-sm" type="button" @click="applyUpdate">Mettre à jour</button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { pwa, applyUpdate } from '../pwa'

const dismissed = ref(false)
const visible = computed(() => pwa.updateReady && !dismissed.value)
// une nouvelle mise à jour réaffiche la fenêtre même si elle avait été reportée
watch(() => pwa.updateReady, () => { dismissed.value = false })
</script>
