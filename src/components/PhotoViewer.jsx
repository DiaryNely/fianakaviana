import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import Icon from './Icon'
import { fullName } from '../lib/format'
import { api } from '../lib/api'

/* Un seul visionneuse pour toute l'appli : openPhoto(person) l'ouvre de n'importe où. */
let current = null
const listeners = new Set()
const emit = (v) => { current = v; listeners.forEach((l) => l()) }

export const openPhoto = (person) => { if (person?.photo) emit(person) }
const close = () => emit(null)

/** Affiche la photo en grand dans une modale (fond sombre, clic ou Échap pour fermer). */
export function PhotoViewerHost() {
  const person = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => current)

  // la miniature s'affiche tout de suite, la version haute définition la remplace dès qu'elle arrive
  const [hd, setHd] = useState(null)
  useEffect(() => {
    setHd(null)
    if (!person?.hd) return
    let live = true
    api.personPhoto(person.hd).then((r) => { if (live && r.photo) setHd(r.photo) }).catch(() => {})
    return () => { live = false }
  }, [person])

  useEffect(() => {
    if (!person) return
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [person])

  return createPortal(
    <AnimatePresence>
      {person && (
        <motion.div
          key="photo-viewer"
          className="photo-viewer"
          role="dialog"
          aria-modal="true"
          aria-label={`Photo de ${fullName(person)}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
        >
          <button className="icon-btn photo-viewer-close" type="button" aria-label="Fermer" onClick={close}>
            <Icon name="x" size={24} />
          </button>
          <motion.img
            src={hd || person.photo}
            alt={fullName(person)}
            initial={{ scale: 0.92 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0.95 }}
            onClick={(e) => e.stopPropagation()}
          />
          <span className="photo-viewer-name">{fullName(person)}</span>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
