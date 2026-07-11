<template>
  <div
    ref="viewport"
    class="tree-viewport"
    :class="{ dragging }"
    @wheel.prevent="onWheel"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
  >
    <div
      ref="stage"
      class="tree-stage"
      :style="{
        width: `${layout.width}px`,
        height: `${layout.height}px`,
        transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`
      }"
    >
      <svg class="tree-edges" :width="layout.width" :height="layout.height" aria-hidden="true">
        <path v-for="(e, i) in layout.edges" :key="i" :class="e.kind === 'couple' ? 'edge-couple' : 'edge-pc'" :d="pathOf(e)" />
        <template v-for="(e, i) in layout.edges" :key="`p${i}`">
          <circle
            :class="['edge-port', e.kind === 'couple' ? 'port-couple' : '']"
            :cx="e.pts[0][0]" :cy="e.pts[0][1]" r="3"
          />
          <circle
            :class="['edge-port', e.kind === 'couple' ? 'port-couple' : '']"
            :cx="e.pts[e.pts.length - 1][0]" :cy="e.pts[e.pts.length - 1][1]" r="3"
          />
        </template>
      </svg>
      <PersonNode
        v-for="n in layout.nodes"
        :key="n.id"
        :person="byId.get(n.id)"
        :x="n.x"
        :y="n.y"
        :selected="n.id === selectedId"
        @select="onSelect"
      />
    </div>

    <div v-if="!layout.nodes.length" class="empty-state" style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center">
      Aucune personne dans cet arbre pour le moment.
    </div>

    <div class="tree-zoom-controls">
      <button class="btn btn-icon btn-sm" type="button" aria-label="Zoomer" @click="zoomBy(1.2)"><AppIcon name="zoom-in" /></button>
      <button class="btn btn-icon btn-sm" type="button" aria-label="Dézoomer" @click="zoomBy(1 / 1.2)"><AppIcon name="zoom-out" /></button>
      <button class="btn btn-icon btn-sm" type="button" aria-label="Ajuster à l'écran" @click="fit"><AppIcon name="maximize" /></button>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import PersonNode from './PersonNode.vue'
import AppIcon from './AppIcon.vue'
import { computeLayout, indexById, CARD_W, CARD_H } from '../utils/genealogy'

const props = defineProps({
  persons: { type: Array, required: true },
  mode: { type: String, default: 'full' },
  focusId: { type: String, default: null },
  selectedId: { type: String, default: null }
})

const emit = defineEmits(['select'])

const viewport = ref(null)
const stage = ref(null)
const view = reactive({ x: 40, y: 40, k: 1 })
const dragging = ref(false)
let pointer = null
let moved = false

const layout = computed(() => computeLayout(props.persons, { mode: props.mode, focusId: props.focusId }))
const byId = computed(() => indexById(props.persons))

// polyligne orthogonale avec coins arrondis, façon connecteurs draw.io
function pathOf(e, radius = 8) {
  const pts = e.pts
  if (pts.length < 3) return pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x},${y}`).join(' ')
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[i + 1]
    const d1 = Math.hypot(x1 - x0, y1 - y0)
    const d2 = Math.hypot(x2 - x1, y2 - y1)
    if (!d1 || !d2) continue
    const r1 = Math.min(radius, d1 / 2)
    const r2 = Math.min(radius, d2 / 2)
    const ax = x1 - ((x1 - x0) / d1) * r1
    const ay = y1 - ((y1 - y0) / d1) * r1
    const bx = x1 + ((x2 - x1) / d2) * r2
    const by = y1 + ((y2 - y1) / d2) * r2
    d += ` L${ax},${ay} Q${x1},${y1} ${bx},${by}`
  }
  d += ` L${pts[pts.length - 1][0]},${pts[pts.length - 1][1]}`
  return d
}

const clampK = (k) => Math.min(2.5, Math.max(0.08, k))

function onWheel(e) {
  const rect = viewport.value.getBoundingClientRect()
  const px = e.clientX - rect.left
  const py = e.clientY - rect.top
  const k2 = clampK(view.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12))
  view.x = px - ((px - view.x) * k2) / view.k
  view.y = py - ((py - view.y) * k2) / view.k
  view.k = k2
}

function zoomBy(factor) {
  const rect = viewport.value.getBoundingClientRect()
  const px = rect.width / 2
  const py = rect.height / 2
  const k2 = clampK(view.k * factor)
  view.x = px - ((px - view.x) * k2) / view.k
  view.y = py - ((py - view.y) * k2) / view.k
  view.k = k2
}

function onPointerDown(e) {
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }
  moved = false
}

function onPointerMove(e) {
  if (!pointer || e.pointerId !== pointer.id) return
  const dx = e.clientX - pointer.x
  const dy = e.clientY - pointer.y
  if (!moved) {
    if (Math.hypot(dx, dy) < 4) return
    // la capture ne démarre qu'au vrai pan, sinon elle vole le click des cartes
    moved = true
    dragging.value = true
    viewport.value.setPointerCapture(e.pointerId)
  }
  view.x += dx
  view.y += dy
  pointer.x = e.clientX
  pointer.y = e.clientY
}

function onPointerUp(e) {
  if (pointer && e.pointerId === pointer.id) {
    viewport.value.releasePointerCapture?.(e.pointerId)
    pointer = null
    dragging.value = false
  }
}

function onSelect(id) {
  if (moved) return
  emit('select', id)
}

function fit() {
  const vp = viewport.value
  if (!vp || !layout.value.width) return
  const rect = vp.getBoundingClientRect()
  const k = clampK(Math.min((rect.width - 48) / layout.value.width, (rect.height - 48) / layout.value.height, 1.1))
  view.k = k
  view.x = (rect.width - layout.value.width * k) / 2
  view.y = (rect.height - layout.value.height * k) / 2
}

function centerOn(personId, targetK = null) {
  const node = layout.value.nodes.find((n) => n.id === personId)
  const vp = viewport.value
  if (!node || !vp) return
  const rect = vp.getBoundingClientRect()
  if (targetK) view.k = clampK(targetK)
  view.x = rect.width / 2 - (node.x + CARD_W / 2) * view.k
  view.y = rect.height / 2 - (node.y + CARD_H / 2) * view.k
}

function printTree() {
  // A4 paysage ≈ 277×190 mm utiles ≈ 1046×718 px à 96 dpi
  const zoom = Math.min(1, 1046 / layout.value.width, 718 / layout.value.height)
  stage.value.style.setProperty('--print-zoom', String(zoom))
  document.body.classList.add('printing-tree')
  const cleanup = () => {
    document.body.classList.remove('printing-tree')
    window.removeEventListener('afterprint', cleanup)
  }
  window.addEventListener('afterprint', cleanup)
  window.print()
}

watch(
  () => [props.mode, props.focusId, props.persons.length && layout.value.width],
  () => requestAnimationFrame(fit)
)

onMounted(fit)

defineExpose({ fit, centerOn, printTree })
</script>
