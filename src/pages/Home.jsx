import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import Icon from '../components/Icon'
import Sheet from '../components/Sheet'
import JoinForm from '../components/JoinForm'
import BaobabScene from '../components/BaobabScene'
import { toast } from '../components/Toast'
import { useMyFamilies, forgetFamily, refreshMyFamilies } from '../lib/myFamilies'
import { useSession } from '../lib/session'
import { usePwa, installApp } from '../lib/pwa'

const list = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } } }
const item = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 380, damping: 32 } } }

function TopBar({ onRefresh, refreshing }) {
  const { isAdmin } = useSession()
  const { canInstall } = usePwa()
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link to="/" className="brand"><img src="/favicon.svg" alt="" />Fianakaviana</Link>
        <span className="spacer" />
        {canInstall && (
          <button className="btn btn-ghost btn-sm" type="button" onClick={installApp}><Icon name="download" size={18} />Installer</button>
        )}
        {onRefresh && (
          <button className="icon-btn" type="button" aria-label="Actualiser mes familles" disabled={refreshing} onClick={onRefresh}>
            <Icon name="refresh" size={21} className={refreshing ? 'spin' : ''} />
          </button>
        )}
        {isAdmin && <Link to="/admin" className="icon-btn" aria-label="Administration"><Icon name="settings" size={21} /></Link>}
      </div>
    </header>
  )
}

const SLAB_COLORS = ['', 'c1', 'c2', 'c3', 'c4']

/** Accueil : uniquement les familles de ce visiteur, ou l'entrée par code s'il n'en a pas encore. */
export default function Home() {
  const families = useMyFamilies()
  const [joining, setJoining] = useState(false)
  const [menu, setMenu] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  async function refresh() {
    if (refreshing) return
    setRefreshing(true)
    const { failed, removed } = await refreshMyFamilies()
    setRefreshing(false)
    if (failed) toast('Impossible d\'actualiser. Vérifiez votre connexion.', 'x')
    else toast(removed ? `À jour, ${removed} famille${removed > 1 ? 's' : ''} introuvable${removed > 1 ? 's' : ''} retirée${removed > 1 ? 's' : ''}` : 'Mes familles sont à jour')
  }

  if (!families.length) {
    return (
      <div className="stage">
        <TopBar />
        <BaobabScene />
        <main className="stage-body">
          <motion.h1
            className="welcome-title"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 170, damping: 22, delay: 0.1 }}
          >
            Fianakaviana
          </motion.h1>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.45 }}>
            <p className="welcome-lead">
              Tongasoa. Retrouvez vos proches, vos ancêtres et les dates à ne pas oublier.
            </p>
            <JoinForm />
          </motion.div>
        </main>
        <div className="stage-foot">
          <Link to="/admin" className="footer-link"><Icon name="settings" size={16} />Administration</Link>
        </div>
      </div>
    )
  }

  return (
    <>
      <TopBar onRefresh={refresh} refreshing={refreshing} />
      <main className="screen screen-flex">
        <h1 className="screen-title">Mes<br />familles</h1>
        <motion.ul className="slabs" variants={list} initial="hidden" animate="show">
          {families.map((f, i) => (
            <motion.li key={f.code} variants={item} style={{ position: 'relative' }}>
              <Link to={`/f/${f.code}`} className={`slab ${SLAB_COLORS[i % SLAB_COLORS.length]}`}>
                <span className="slab-initial" aria-hidden="true">{f.nom[0]}</span>
                <span className="slab-name">{f.nom}</span>
                <span className="slab-meta">
                  {f.membersCount} {f.membersCount > 1 ? 'personnes' : 'personne'}
                  {f.description ? `. ${f.description}` : ''}
                </span>
              </Link>
              <button className="icon-btn slab-more" type="button" aria-label={`Options pour ${f.nom}`} style={{ color: i % SLAB_COLORS.length === 1 ? 'var(--night)' : '#fff' }} onClick={() => setMenu(f)}>
                <Icon name="more" size={22} />
              </button>
            </motion.li>
          ))}
        </motion.ul>

        <button className="btn btn-outline btn-block" type="button" style={{ marginTop: 22 }} onClick={() => setJoining(true)}>
          <Icon name="plus" size={20} />Ouvrir une autre famille
        </button>
        <footer className="page-foot">
          <Link to="/admin" className="footer-link" style={{ color: 'var(--muted)' }}><Icon name="settings" size={16} />Administration</Link>
        </footer>
      </main>

      <Sheet open={joining} onClose={() => setJoining(false)} title="Ouvrir une famille">
        <p className="muted">Entrez le code de 6 caractères transmis par la famille.</p>
        <JoinForm autoFocus onJoined={() => setJoining(false)} />
      </Sheet>

      <Sheet open={Boolean(menu)} onClose={() => setMenu(null)} title={menu?.nom}>
        <div className="menu">
          <Link to={`/f/${menu?.code}`} className="row" onClick={() => setMenu(null)}><Icon name="tree" />Ouvrir l'arbre</Link>
          <Link to={`/f/${menu?.code}/anniversaires`} className="row" onClick={() => setMenu(null)}><Icon name="calendar" />Anniversaires</Link>
          <button
            type="button"
            className="row danger"
            onClick={() => { forgetFamily(menu.code); toast(`${menu.nom} retirée de vos familles`); setMenu(null) }}
          >
            <Icon name="x" />Retirer de mes familles
          </button>
        </div>
        <p className="hint" style={{ marginTop: 12 }}>La famille reste accessible avec son code.</p>
      </Sheet>
    </>
  )
}
