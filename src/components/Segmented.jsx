import { useId } from 'react'
import { motion } from 'motion/react'

/** Choix exclusif à pastille glissante (ex. Homme / Femme). */
export default function Segmented({ value, onChange, options, label }) {
  const uid = useId()
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {value === o.value && (
            <motion.span layoutId={`seg-${uid}`} className="seg-thumb" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />
          )}
          <span className="seg-label">{o.label}</span>
        </button>
      ))}
    </div>
  )
}
