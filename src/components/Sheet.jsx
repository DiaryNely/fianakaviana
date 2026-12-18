import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import Icon from './Icon'
import { useIsDesktop, useIsWide } from '../lib/useMedia'

const spring = { type: 'spring', stiffness: 420, damping: 38, mass: 0.9 }

/**
 * Feuille glissée depuis le bas sur téléphone (fermeture au glisser),
 * dialogue centré sur tablette/bureau, ou panneau latéral (variant="side").
 */
export default function Sheet({ open, onClose, title, children, footer, variant = 'dialog', modal = true, label }) {
  const wide = useIsWide()
  const desktop = useIsDesktop()
  const drag = useDragControls()
  const panel = useRef(null)

  const mode = variant === 'side' && desktop ? 'side' : wide && variant !== 'side' ? 'dialog' : 'sheet'
  const showBackdrop = modal && mode !== 'side'

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (open && mode !== 'side') {
      const t = setTimeout(() => (panel.current?.querySelector('[data-autofocus]') || panel.current?.querySelector('input, textarea, select'))?.focus({ preventScroll: true }), 260)
      return () => clearTimeout(t)
    }
  }, [open, mode])

  const motionProps = {
    sheet: { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' } },
    dialog: {
      initial: { opacity: 0, scale: 0.96, x: '-50%', y: '-46%' },
      animate: { opacity: 1, scale: 1, x: '-50%', y: '-50%' },
      exit: { opacity: 0, scale: 0.97, x: '-50%', y: '-48%' }
    },
    side: { initial: { opacity: 0, x: 40 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: 40 } }
  }[mode]

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          {showBackdrop && (
            <motion.div
              key="backdrop"
              className="sheet-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
            />
          )}
          <motion.div
            key="panel"
            ref={panel}
            role={modal ? 'dialog' : 'region'}
            aria-modal={modal && mode !== 'side' ? true : undefined}
            aria-label={label || title}
            className={`sheet ${mode === 'sheet' ? (variant === 'side' ? 'peek' : '') : mode}`}
            {...motionProps}
            transition={spring}
            drag={mode === 'sheet' ? 'y' : false}
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.9 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) onClose?.()
            }}
          >
            {mode === 'sheet' && <div className="sheet-grip" onPointerDown={(e) => drag.start(e)} />}
            {title === '' && (
              <button className="icon-btn sheet-close" type="button" aria-label="Fermer" onClick={onClose}>
                <Icon name="x" size={22} />
              </button>
            )}
            {title && (
              <div className="sheet-head" onPointerDown={(e) => mode === 'sheet' && drag.start(e)}>
                <h2 className="sheet-title">{title}</h2>
                <button className="icon-btn" type="button" aria-label="Fermer" onClick={onClose}>
                  <Icon name="x" size={22} />
                </button>
              </div>
            )}
            <div className="sheet-body">{children}</div>
            {footer && <div className="sheet-foot">{footer}</div>}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  )
}
