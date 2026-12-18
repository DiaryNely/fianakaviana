import { useMemo } from 'react'
import { Navigate } from 'react-router-dom'
import { motion } from 'motion/react'
import Avatar from '../components/Avatar'
import { useFamilyContext } from './FamilyLayout'
import { useSession } from '../lib/session'
import { familyStats, ageOf } from '../lib/genealogy'
import { fullName } from '../lib/format'
import { formatCode } from '../lib/api'

/** Chiffres de la famille (admin) : calculés à la volée, jamais stockés. */
export default function StatsPage() {
  const { family } = useFamilyContext()
  const { isAdmin } = useSession()
  const s = useMemo(() => familyStats(family.persons), [family.persons])
  if (!isAdmin) return <Navigate to={`/f/${family.code}`} replace />

  const figures = [
    { label: 'Personnes', value: s.total },
    { label: 'En vie', value: s.vivants },
    { label: 'Générations', value: s.generations },
    { label: 'Unions', value: s.relations.couples }
  ]
  const share = s.total ? Math.round((s.hommes / s.total) * 100) : 50

  return (
    <motion.main className="screen with-tabbar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
      <h1 className="screen-title">Chiffres</h1>
      <p className="screen-lead">Calculés en direct depuis l'arbre de la famille {family.nom}.</p>

      <div className="figures section">
        {figures.map((f, i) => (
          <motion.div
            key={f.label}
            className="figure"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 * i, type: 'spring', stiffness: 380, damping: 30 }}
          >
            <div className="figure-value">{f.value}</div>
            <div className="figure-label">{f.label}</div>
          </motion.div>
        ))}
      </div>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Hommes et femmes</h2>
          <span className="section-note mono">{s.hommes} / {s.femmes}</span>
        </div>
        <div className="bar" role="img" aria-label={`${s.hommes} hommes et ${s.femmes} femmes`}>
          <motion.i initial={{ width: 0 }} animate={{ width: `${share}%` }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} />
        </div>
        <p className="hint" style={{ marginTop: 8 }}>{s.decedes} personne{s.decedes > 1 ? 's' : ''} décédée{s.decedes > 1 ? 's' : ''}, {s.relations.parentLinks} liens parent-enfant.</p>
      </section>

      <section className="section">
        <h2 className="section-title" style={{ marginBottom: 8 }}>Repères</h2>
        <div className="list">
          <div className="row" style={{ cursor: 'default' }}>
            {s.doyen ? <Avatar person={s.doyen} size="sm" /> : null}
            <span className="row-main">
              <span className="row-sub">Doyen{s.doyen?.genre === 'F' ? 'ne' : ''} de la famille</span>
              <span className="row-title" style={{ display: 'block' }}>{s.doyen ? `${fullName(s.doyen)}, ${ageOf(s.doyen)} ans` : 'Inconnu'}</span>
            </span>
          </div>
          <div className="row" style={{ cursor: 'default' }}>
            <span className="row-main">
              <span className="row-sub">Âge moyen des personnes en vie</span>
              <span className="row-title" style={{ display: 'block' }}>{s.ageMoyen !== null ? `${s.ageMoyen} ans` : 'Non calculable'}</span>
            </span>
          </div>
          <div className="row" style={{ cursor: 'default' }}>
            <span className="row-main">
              <span className="row-sub">Code de partage</span>
              <span className="row-title mono" style={{ display: 'block', letterSpacing: '0.12em' }}>{formatCode(family.code)}</span>
            </span>
          </div>
        </div>
      </section>
    </motion.main>
  )
}
