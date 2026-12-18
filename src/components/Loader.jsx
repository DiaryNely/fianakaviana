import { motion } from 'motion/react'

const LINKS = ['M32 24V28Q32 31 29 31H19Q16 31 16 33V34', 'M32 28Q32 31 35 31H45Q48 31 48 33V34']
const PEOPLE = [[32, 11], [16, 40], [48, 40]]
const loop = { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }

/**
 * Loader de marque : le parent apparaît, les liens se tracent,
 * puis les enfants arrivent. Une famille qui se dessine.
 */
export default function Loader({ label = 'Chargement', size = 64, full = false }) {
  const content = (
    <div className="loader" role="status" aria-label={label}>
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <g transform="translate(0 3.5)">
          {LINKS.map((d) => (
            <motion.path
              key={d}
              d={d}
              stroke="var(--saffron-deep)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1, 1, 0], opacity: [0, 1, 1, 0] }}
              transition={{ ...loop, times: [0.15, 0.45, 0.85, 1] }}
            />
          ))}
          {PEOPLE.map(([cx, cy], i) => (
            <motion.g
              key={i}
              fill="var(--jacaranda)"
              style={{ originX: `${cx}px`, originY: `${cy + 5}px` }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [0, 1.08, 1, 1, 0], opacity: [0, 1, 1, 1, 0] }}
              transition={{ ...loop, times: i === 0 ? [0, 0.12, 0.2, 0.85, 1] : [0.4, 0.52, 0.6, 0.85, 1] }}
            >
              <circle cx={cx} cy={cy} r="3.8" />
              <path d={`M${cx - 7} ${cy + 10.5}A7 6 0 0 1 ${cx + 7} ${cy + 10.5}Z`} />
            </motion.g>
          ))}
        </g>
      </svg>
      {label && <span>{label}</span>}
    </div>
  )
  return full ? <div className="loader-full">{content}</div> : content
}
