import { motion } from 'motion/react'

const NIGHT = '#1a1240'

const LEAVES = [[-58, 146], [-18, 126], [28, 128], [60, 150]]

function Baobab({ x, scale = 1, color = NIGHT }) {
  // tronc en bouteille très large à la base, quelques branches courtes, touffes de feuilles au bout
  return (
    <g transform={`translate(${x} 0) scale(${scale})`} style={{ transformOrigin: '0px 306px' }} fill={color} stroke={color} strokeLinecap="round">
      <path stroke="none" d="M-32 308C-28 270-23 236-20 202C-19 191-15 185-9 181H9C15 185 19 191 20 202C23 236 28 270 32 308Z" />
      <g strokeWidth="11" fill="none">
        <path d="M-10 186C-24 178-40 172-56 152" />
        <path d="M-3 184C-6 166-11 150-17 132" />
        <path d="M4 184C8 166 16 152 27 134" />
        <path d="M10 186C26 178 42 174 58 156" />
      </g>
      {LEAVES.map(([cx, cy], i) => (
        <g key={i} stroke="none">
          <circle cx={cx} cy={cy} r="10" />
          <circle cx={cx - 11} cy={cy + 4} r="7" />
          <circle cx={cx + 11} cy={cy + 3} r="7" />
        </g>
      ))}
    </g>
  )
}

/** Allée des baobabs au crépuscule : le soleil se lève derrière les silhouettes. */
export default function BaobabScene() {
  return (
    <motion.div className="scene" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
      <svg viewBox="0 0 390 340" preserveAspectRatio="xMidYMax meet" overflow="visible">
        <motion.circle
          cx="262"
          cy="238"
          r="70"
          fill="#ffb02e"
          initial={{ cy: 330 }}
          animate={{ cy: 238 }}
          transition={{ type: 'spring', stiffness: 40, damping: 16, delay: 0.25 }}
        />
        <g opacity="0.55"><Baobab x={196} scale={0.5} color="#33207a" /></g>
        <g opacity="0.55"><Baobab x={352} scale={0.42} color="#33207a" /></g>
        <motion.g initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 90, damping: 18, delay: 0.1 }}>
          <Baobab x={92} scale={1.08} />
          <Baobab x={300} scale={0.74} />
        </motion.g>
        {/* horizon : se prolonge bien au-delà de la scène pour couvrir toute la largeur de l'écran */}
        <path d="M-1600 296H0C90 288 180 296 270 290S360 292 390 290H2000V900H-1600Z" fill={NIGHT} />
      </svg>
    </motion.div>
  )
}
