import { AnimatePresence, motion } from 'motion/react'
import { createStore, useStore } from '../lib/store'
import Icon from './Icon'

const toasts = createStore({ current: null })
let timer = null

/** Confirmation brève en bas d'écran : « Ajouté », « Lien copié »… */
export function toast(message, icon = 'check') {
  clearTimeout(timer)
  toasts.set({ current: { id: Date.now(), message, icon } })
  timer = setTimeout(() => toasts.set({ current: null }), 2600)
}

export function ToastHost() {
  const { current } = useStore(toasts)
  return (
    <div className="toast-wrap" aria-live="polite">
      <AnimatePresence>
        {current && (
          <motion.div
            key={current.id}
            className="toast"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 500, damping: 34 }}
          >
            <Icon name={current.icon} size={20} />
            {current.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
