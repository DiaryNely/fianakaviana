import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import PersonCard from './PersonCard'
import { openPhoto } from './PhotoViewer'
import { useCardDrag } from '../lib/useCardDrag'
import { computeLayout, indexById, CARD_W, CARD_H } from '../lib/genealogy'

const clampK = (k) => Math.min(2.5, Math.max(0.08, k))
const READABLE_K = 0.72 // en dessous, les fiches deviennent illisibles sur téléphone
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// polyligne orthogonale à coins arrondis
function pathOf(pts, radius = 10) {
  if (pts.length < 3) return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ')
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
    d += ` L${x1 - ((x1 - x0) / d1) * r1},${y1 - ((y1 - y0) / d1) * r1} Q${x1},${y1} ${x1 + ((x2 - x1) / d2) * r2},${y1 + ((y2 - y1) / d2) * r2}`
  }
  const last = pts[pts.length - 1]
  return `${d} L${last[0]},${last[1]}`
}

const Edges = memo(function Edges({ layout }) {
  return (
    <svg className="tree-edges" width={layout.width} height={layout.height} aria-hidden="true">
      {layout.edges.map((e, i) => (
        <path key={i} className={`edge ${e.kind === 'couple' ? 'couple' : ''}`} d={pathOf(e.pts)} />
      ))}
    </svg>
  )
})

const Nodes = memo(function Nodes({ layout, byId, selectedId, onSelect, onPhoto }) {
  return layout.nodes.map((n) => (
    <PersonCard key={n.id} person={byId.get(n.id)} x={n.x} y={n.y} selected={n.id === selectedId} onSelect={onSelect} onPhoto={onPhoto} />
  ))
})

/**
 * Canevas de l'arbre : déplacement au doigt / à la souris, pinch, molette.
 * La transformation est écrite directement dans le DOM (pas de re-rendu à chaque mouvement).
 */
const TreeCanvas = forwardRef(function TreeCanvas({ persons, mode, focusId, selectedId, onSelect, onBackground, canDrag = false, onDropPerson }, ref) {
  const viewport = useRef(null)
  const stage = useRef(null)
  const view = useRef({ x: 0, y: 0, k: 1 })
  const anim = useRef(0)
  const [dragging, setDragging] = useState(false)
  const gesture = useRef({ pointers: new Map(), pinch: null, last: null, moved: false })

  const layout = useMemo(() => computeLayout(persons, { mode, focusId }), [persons, mode, focusId])
  const byId = useMemo(() => indexById(persons), [persons])

  const paint = useCallback(() => {
    const { x, y, k } = view.current
    if (stage.current) stage.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${k})`
  }, [])

  const animateTo = useCallback((target, duration = 420) => {
    cancelAnimationFrame(anim.current)
    if (reduceMotion()) { view.current = target; paint(); return }
    const from = { ...view.current }
    const t0 = performance.now()
    const ease = (t) => 1 - Math.pow(1 - t, 3)
    const step = (now) => {
      const t = Math.min(1, (now - t0) / duration)
      const e = ease(t)
      view.current = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, k: from.k + (target.k - from.k) * e }
      paint()
      if (t < 1) anim.current = requestAnimationFrame(step)
    }
    anim.current = requestAnimationFrame(step)
  }, [paint])

  const fit = useCallback((readable = false, animated = true) => {
    const vp = viewport.current
    if (!vp || !layout.width) return
    const rect = vp.getBoundingClientRect()
    const fitK = clampK(Math.min((rect.width - 32) / layout.width, (rect.height - 200) / layout.height, 1.1))
    let target
    if (readable && rect.width < 720 && fitK < READABLE_K) {
      // arbre plus grand que l'écran : lisible d'abord, centré sur la génération du haut
      const top = Math.min(...layout.nodes.map((n) => n.y))
      const roots = layout.nodes.filter((n) => n.y === top)
      const cx = roots.reduce((t, n) => t + n.x + CARD_W / 2, 0) / roots.length
      target = { k: READABLE_K, x: rect.width / 2 - cx * READABLE_K, y: 92 - top * READABLE_K }
    } else {
      target = { k: fitK, x: (rect.width - layout.width * fitK) / 2, y: 76 + (rect.height - 200 - layout.height * fitK) / 2 }
    }
    if (animated) animateTo(target)
    else { view.current = target; paint() }
  }, [layout, animateTo, paint])

  const centerOn = useCallback((id, k = null, anchorY = 0.5, anchorX = 0.5) => {
    const node = layout.nodes.find((n) => n.id === id)
    const vp = viewport.current
    if (!node || !vp) return
    const rect = vp.getBoundingClientRect()
    const kk = k ? clampK(k) : view.current.k
    animateTo({
      k: kk,
      x: rect.width * anchorX - (node.x + CARD_W / 2) * kk,
      y: rect.height * anchorY - (node.y + CARD_H / 2) * kk
    })
  }, [layout, animateTo])

  const zoomBy = useCallback((factor) => {
    const rect = viewport.current.getBoundingClientRect()
    const { x, y, k } = view.current
    const k2 = clampK(k * factor)
    const px = rect.width / 2
    const py = rect.height / 2
    animateTo({ k: k2, x: px - ((px - x) * k2) / k, y: py - ((py - y) * k2) / k }, 220)
  }, [animateTo])

  const print = useCallback(() => {
    const zoom = Math.min(1, 1046 / layout.width, 718 / layout.height)
    stage.current.style.setProperty('--print-zoom', String(zoom))
    window.print()
  }, [layout])

  useImperativeHandle(ref, () => ({ fit, centerOn, zoomBy, print }), [fit, centerOn, zoomBy, print])

  // premier affichage et changement de filtre : cadrage automatique
  useLayoutEffect(() => { fit(true, false) }, [mode, focusId, layout.width > 0]) // eslint-disable-line react-hooks/exhaustive-deps

  // molette : écouteur natif non passif pour bloquer le défilement de la page
  useEffect(() => {
    const vp = viewport.current
    const onWheel = (e) => {
      e.preventDefault()
      cancelAnimationFrame(anim.current)
      const rect = vp.getBoundingClientRect()
      const px = e.clientX - rect.left
      const py = e.clientY - rect.top
      const { x, y, k } = view.current
      const k2 = clampK(k * Math.exp(-e.deltaY * 0.0016))
      view.current = { k: k2, x: px - ((px - x) * k2) / k, y: py - ((py - y) * k2) / k }
      paint()
    }
    vp.addEventListener('wheel', onWheel, { passive: false })
    return () => vp.removeEventListener('wheel', onWheel)
  }, [paint])

  // administration : glisser une fiche sur une autre pour les relier
  const pan = useCallback((dx, dy) => {
    view.current.x += dx
    view.current.y += dy
    paint()
  }, [paint])
  const onCardLift = useCallback(() => {
    const g = gesture.current
    g.moved = true // le clic qui suit le dépôt ne doit pas ouvrir la fiche
    g.last = null
  }, [])
  const card = useCardDrag({ enabled: canDrag, viewport, pan, onDrop: onDropPerson, onStart: onCardLift })

  function onPointerDown(e) {
    const g = gesture.current
    cancelAnimationFrame(anim.current)
    card.down(e)
    g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (g.pointers.size === 1) {
      g.last = { x: e.clientX, y: e.clientY }
      g.moved = false
    } else if (g.pointers.size === 2) {
      const [a, b] = [...g.pointers.values()]
      g.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
      g.moved = true
      setDragging(true)
      for (const id of g.pointers.keys()) { try { viewport.current.setPointerCapture(id) } catch { /* relâché */ } }
    }
  }

  function onPointerMove(e) {
    if (card.move(e)) return
    const g = gesture.current
    if (!g.pointers.has(e.pointerId)) return
    g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const v = view.current

    if (g.pointers.size >= 2 && g.pinch) {
      const [a, b] = [...g.pointers.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const rect = viewport.current.getBoundingClientRect()
      if (g.pinch.dist > 0 && dist > 0) {
        const px = mid.x - rect.left
        const py = mid.y - rect.top
        const k2 = clampK(v.k * (dist / g.pinch.dist))
        v.x = px - ((px - v.x) * k2) / v.k
        v.y = py - ((py - v.y) * k2) / v.k
        v.k = k2
      }
      v.x += mid.x - g.pinch.mid.x
      v.y += mid.y - g.pinch.mid.y
      g.pinch = { dist, mid }
      paint()
      return
    }

    if (!g.last) return
    const dx = e.clientX - g.last.x
    const dy = e.clientY - g.last.y
    if (!g.moved) {
      if (Math.hypot(dx, dy) < 5) return
      g.moved = true // la capture ne démarre qu'au vrai déplacement, sinon elle volerait le tap des fiches
      setDragging(true)
      viewport.current.setPointerCapture(e.pointerId)
    }
    v.x += dx
    v.y += dy
    g.last = { x: e.clientX, y: e.clientY }
    paint()
  }

  function onPointerUp(e) {
    card.up(e)
    const g = gesture.current
    if (!g.pointers.has(e.pointerId)) return
    g.pointers.delete(e.pointerId)
    try { viewport.current.releasePointerCapture?.(e.pointerId) } catch { /* relâché */ }
    if (g.pointers.size < 2) g.pinch = null
    if (g.pointers.size === 1) {
      const [rest] = [...g.pointers.values()]
      g.last = { x: rest.x, y: rest.y }
    }
    if (g.pointers.size === 0) {
      g.last = null
      setDragging(false)
    }
  }

  const handleSelect = useCallback((id) => {
    if (!gesture.current.moved) onSelect(id)
  }, [onSelect])

  const handlePhoto = useCallback((person) => {
    if (!gesture.current.moved) openPhoto(person)
  }, [])

  return (
    <div
      ref={viewport}
      className={`tree-viewport ${dragging ? 'dragging' : ''} ${canDrag ? 'can-link' : ''}`}
      onContextMenu={canDrag ? (e) => e.preventDefault() : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClick={(e) => { if (!e.target.closest('.pcard') && !gesture.current.moved) onBackground?.() }}
    >
      <div ref={stage} className="tree-stage" style={{ width: layout.width, height: layout.height }}>
        <Edges layout={layout} />
        <Nodes layout={layout} byId={byId} selectedId={selectedId} onSelect={handleSelect} onPhoto={handlePhoto} />
      </div>
    </div>
  )
})

export default TreeCanvas
