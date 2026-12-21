import { useCallback, useEffect, useRef } from 'react'

const LONG_PRESS_MS = 380 // au doigt : appui long avant de soulever une fiche (sinon on déplace l'arbre)
const EDGE = 56 // bande en bordure de l'écran où l'arbre défile tout seul pendant le glisser

/**
 * Glisser une fiche sur une autre. Fonctionne à la souris (dès 6 px) et au doigt (appui long).
 * `pan(dx, dy)` fait défiler l'arbre quand on approche d'un bord.
 */
export function useCardDrag({ enabled, viewport, pan, onDrop, onStart }) {
  const drag = useRef(null)

  const cleanup = useCallback(() => {
    const d = drag.current
    if (!d) return
    clearTimeout(d.timer)
    cancelAnimationFrame(d.raf)
    d.ghost?.remove()
    d.source.removeAttribute('data-dragging')
    d.over?.removeAttribute('data-drop')
    drag.current = null
  }, [])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && cleanup()
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); cleanup() }
  }, [cleanup])

  const place = useCallback((d) => {
    d.ghost.style.transform = `translate(${d.x - d.offX}px, ${d.y - d.offY}px) scale(${d.scale}) rotate(2deg)`
    const el = document.elementFromPoint(d.x, d.y)?.closest('.tree-stage [data-person]')
    const over = el && el !== d.source ? el : null
    if (over !== d.over) {
      d.over?.removeAttribute('data-drop')
      over?.setAttribute('data-drop', '')
      d.over = over
    }
  }, [])

  const lift = useCallback(() => {
    const d = drag.current
    if (!d || d.active) return
    d.active = true
    const rect = d.source.getBoundingClientRect()
    d.scale = rect.width / d.source.offsetWidth
    d.offX = d.startX - rect.left
    d.offY = d.startY - rect.top
    d.ghost = d.source.cloneNode(true)
    d.ghost.classList.add('pcard-ghost')
    d.ghost.removeAttribute('data-person')
    document.body.appendChild(d.ghost)
    d.source.setAttribute('data-dragging', '')
    try { viewport.current.setPointerCapture(d.pointerId) } catch { /* pointeur relâché */ }
    navigator.vibrate?.(12)
    onStart?.()
    place(d)

    const scroll = () => {
      if (drag.current !== d) return
      // une fiche saisie près d'un bord ne doit pas faire défiler l'arbre avant qu'on l'ait vraiment déplacée
      if (Math.hypot(d.x - d.startX, d.y - d.startY) < 40) { d.raf = requestAnimationFrame(scroll); return }
      const r = viewport.current.getBoundingClientRect()
      const speed = (dist) => Math.ceil(((EDGE - Math.max(0, dist)) / EDGE) * 12)
      const dx = d.x - r.left < EDGE ? speed(d.x - r.left) : r.right - d.x < EDGE ? -speed(r.right - d.x) : 0
      const dy = d.y - r.top < EDGE ? speed(d.y - r.top) : r.bottom - d.y < EDGE ? -speed(r.bottom - d.y) : 0
      if (dx || dy) { pan(dx, dy); place(d) }
      d.raf = requestAnimationFrame(scroll)
    }
    d.raf = requestAnimationFrame(scroll)
  }, [viewport, pan, onStart, place])

  /** À appeler au pointerdown ; ne fait rien si on n'appuie pas sur une fiche. */
  const down = useCallback((e) => {
    if (drag.current) { cleanup(); return } // un second doigt annule le glisser
    if (!enabled || e.button > 0) return
    const source = e.target.closest('.tree-stage [data-person]')
    if (!source) return
    const d = { source, id: source.dataset.person, pointerId: e.pointerId, mouse: e.pointerType === 'mouse', startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, active: false }
    drag.current = d
    if (!d.mouse) d.timer = setTimeout(lift, LONG_PRESS_MS)
  }, [enabled, lift, cleanup])

  /** Renvoie true si le mouvement est pris par le glisser (l'arbre ne doit pas se déplacer). */
  const move = useCallback((e) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pointerId) return false
    d.x = e.clientX
    d.y = e.clientY
    if (d.active) { place(d); return true }
    const distance = Math.hypot(d.x - d.startX, d.y - d.startY)
    if (d.mouse && distance > 6) { lift(); return true }
    if (!d.mouse && distance > 8) cleanup() // le doigt a bougé avant l'appui long : c'est un déplacement de l'arbre
    return false
  }, [lift, place, cleanup])

  /** Renvoie true si on terminait un glisser (le clic qui suit doit être ignoré). */
  const up = useCallback((e) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pointerId) return false
    const wasActive = d.active
    const target = wasActive && e.type === 'pointerup' ? d.over?.dataset.person : null
    const source = d.id
    cleanup()
    if (target) onDrop?.(source, target)
    return wasActive
  }, [cleanup, onDrop])

  return { down, move, up }
}
