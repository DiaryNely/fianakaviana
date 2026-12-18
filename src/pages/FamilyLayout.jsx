import { createContext, useContext, useState } from 'react'
import { Link, NavLink, Outlet, useParams } from 'react-router-dom'
import Icon from '../components/Icon'
import Loader from '../components/Loader'
import TabBar from '../components/TabBar'
import { toast } from '../components/Toast'
import { useFamily } from '../lib/useFamily'
import { useSession } from '../lib/session'

const FamilyContext = createContext(null)
export const useFamilyContext = () => useContext(FamilyContext)

/** Cadre commun aux pages d'une famille, ouverte par son code de partage. */
export default function FamilyLayout() {
  const { code } = useParams()
  const { family, loading, error, reload } = useFamily(code)
  const { isAdmin } = useSession()
  const [refreshing, setRefreshing] = useState(false)

  async function refresh() {
    if (refreshing) return
    setRefreshing(true)
    const fresh = await reload()
    setRefreshing(false)
    if (fresh) toast('Famille à jour')
    else toast('Impossible d\'actualiser. Vérifiez votre connexion.', 'x')
  }

  if (!family) {
    return (
      <>
        <header className="topbar">
          <div className="topbar-inner">
            <Link to="/" className="icon-btn" aria-label="Retour à mes familles"><Icon name="chevron-left" size={24} /></Link>
          </div>
        </header>
        {loading ? (
          <Loader label="Ouverture de la famille" />
        ) : (
          <main className="screen">
            <div className="empty" style={{ paddingTop: '18vh' }}>
              <h3>{error?.status === 404 ? 'Ce code ne mène à aucune famille' : 'Impossible d\'ouvrir la famille'}</h3>
              <p>
                {error?.status === 404
                  ? 'Le lien a peut-être été remplacé. Demandez le nouveau code à la personne qui gère la famille.'
                  : error?.message}
              </p>
              <div style={{ display: 'grid', gap: 8, maxWidth: 320, margin: '24px auto 0' }}>
                {error?.status !== 404 && <button className="btn btn-primary" type="button" onClick={reload}>Réessayer</button>}
                <Link className="btn btn-outline" to="/">Mes familles</Link>
              </div>
            </div>
          </main>
        )}
      </>
    )
  }

  const base = `/f/${family.code}`
  const tabs = [
    { to: base, end: true, icon: 'tree', label: 'Arbre' },
    { to: `${base}/anniversaires`, icon: 'calendar', label: 'Anniversaires' },
    ...(isAdmin ? [{ to: `${base}/stats`, icon: 'chart', label: 'Chiffres' }] : [])
  ]

  return (
    <FamilyContext.Provider value={{ family, reload }}>
      <header className="topbar bordered">
        <div className="topbar-inner">
          <Link to="/" className="icon-btn" aria-label="Retour à mes familles"><Icon name="chevron-left" size={24} /></Link>
          <span className="topbar-title">{family.nom}</span>
          <nav className="desktop-tabs" aria-label="Sections de la famille">
            {tabs.map((t) => (
              <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? 'active' : '')}>
                <Icon name={t.icon} size={17} />{t.label}
              </NavLink>
            ))}
          </nav>
          <button className="icon-btn" type="button" aria-label="Actualiser" disabled={refreshing} onClick={refresh}>
            <Icon name="refresh" size={21} className={refreshing ? 'spin' : ''} />
          </button>
          {isAdmin && (
            <Link to="/admin" className="icon-btn" aria-label="Administration"><Icon name="settings" size={21} /></Link>
          )}
        </div>
      </header>
      <Outlet />
      <TabBar items={tabs} />
    </FamilyContext.Provider>
  )
}
