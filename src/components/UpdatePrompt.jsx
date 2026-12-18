import { AnimatePresence, motion } from 'motion/react'
import { usePwa, applyUpdate, dismissUpdate } from '../lib/pwa'

/** Fenêtre de mise à jour de la PWA : n'apparaît que lorsqu'une nouvelle version est prête. */
export default function UpdatePrompt() {
  const { updateReady, updating } = usePwa()

  return (
    <AnimatePresence>
      {(updateReady || updating) && (
        <motion.div
          className="update"
          role="alertdialog"
          aria-labelledby="update-title"
          aria-describedby="update-text"
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 60 }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
        >
          <div className="update-top">
            <div className="update-badge">
              <img src="/favicon.svg" alt="" />
              <motion.span
                className="update-ring"
                animate={{ scale: [1, 1.18], opacity: [0.9, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
              />
            </div>
            <div>
              <h2 id="update-title">{updating ? 'Mise à jour en cours' : 'Nouvelle version disponible'}</h2>
              <p id="update-text">
                {updating ? 'Fianakaviana redémarre dans un instant.' : 'Une version plus récente de Fianakaviana est prête.'}
              </p>
            </div>
          </div>

          {updating ? (
            <div className="update-progress" aria-hidden="true">
              <motion.i animate={{ x: ['-100%', '260%'] }} transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }} />
            </div>
          ) : (
            <div className="update-actions">
              <button className="btn btn-later" type="button" onClick={dismissUpdate}>Plus tard</button>
              <button className="btn btn-now" type="button" onClick={applyUpdate}>Mettre à jour</button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
