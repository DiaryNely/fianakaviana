import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import Icon from '../components/Icon'
import Sheet from '../components/Sheet'
import Loader from '../components/Loader'
import { toast } from '../components/Toast'
import { api, shareUrl, formatCode } from '../lib/api'
import { logout } from '../lib/session'

const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`

/** Gestion des familles : création, partage du code, renommage, suppression. */
export default function AdminFamilies() {
  const navigate = useNavigate()
  const [families, setFamilies] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [menu, setMenu] = useState(null)
  const [sharing, setSharing] = useState(null)
  const [editing, setEditing] = useState(null) // {} pour une création
  const [confirm, setConfirm] = useState(null) // { type: 'delete' | 'code', family }

  const load = useCallback(async () => {
    try {
      setFamilies(await api.listFamilies())
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [])
  useEffect(() => { load() }, [load])

  async function refresh() {
    if (refreshing) return
    setRefreshing(true)
    await load()
    setRefreshing(false)
    toast('Liste à jour')
  }

  async function copyLink(f) {
    try {
      await navigator.clipboard.writeText(shareUrl(f.code))
      toast('Lien copié')
    } catch {
      toast('Copie impossible, sélectionnez le lien', 'x')
    }
  }

  async function nativeShare(f) {
    const data = { title: `Famille ${f.nom}`, text: `Ouvrez l'arbre de la famille ${f.nom} sur Fianakaviana (code ${formatCode(f.code)})`, url: shareUrl(f.code) }
    if (navigator.share) {
      try { await navigator.share(data) } catch { /* partage annulé */ }
    } else copyLink(f)
  }

  async function runConfirm() {
    const { type, family } = confirm
    try {
      if (type === 'delete') {
        await api.deleteFamily(family.id)
        toast(`Famille ${family.nom} supprimée`)
      } else {
        const updated = await api.newCode(family.id)
        toast(`Nouveau code : ${formatCode(updated.code)}`)
        setSharing({ ...family, code: updated.code })
      }
      setConfirm(null)
      load()
    } catch (e) {
      toast(e.message, 'x')
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="icon-btn" aria-label="Accueil"><Icon name="chevron-left" size={24} /></Link>
          <span className="topbar-title">Administration</span>
          <button className="icon-btn" type="button" aria-label="Actualiser" disabled={refreshing} onClick={refresh}>
            <Icon name="refresh" size={21} className={refreshing ? 'spin' : ''} />
          </button>
          <button className="icon-btn" type="button" aria-label="Se déconnecter" onClick={() => logout().then(() => navigate('/'))}>
            <Icon name="log-out" size={21} />
          </button>
        </div>
      </header>

      <motion.main className="screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <div className="section-head" style={{ marginTop: 12 }}>
          <h1 className="screen-title" style={{ margin: 0 }}>Familles</h1>
          <button className="btn btn-accent btn-sm" type="button" onClick={() => setEditing({})}><Icon name="plus" size={18} />Nouvelle</button>
        </div>
        <p className="screen-lead">Chaque famille a un code. Les personnes qui le reçoivent voient l'arbre, sans compte.</p>

        {error && <div className="alert" role="alert" style={{ marginTop: 16 }}>{error}</div>}
        {!families && !error && <Loader label="Chargement des familles" />}

        {families && (
          families.length ? (
            <ul className="slabs">
              {families.map((f, i) => (
                <li key={f.id}>
                  <button type="button" className={`slab ${['', 'c1', 'c2', 'c3', 'c4'][i % 5]}`} onClick={() => setMenu(f)}>
                    <span className="slab-initial" aria-hidden="true">{f.nom[0]}</span>
                    <span className="slab-code">{formatCode(f.code)}</span>
                    <span className="slab-name">{f.nom}</span>
                    <span className="slab-meta">{plural(f.membersCount, 'personne')}. Toucher pour gérer.</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty">
              <h3>Aucune famille</h3>
              <p>Créez la première pour commencer son arbre.</p>
            </div>
          )
        )}
      </motion.main>

      {/* Actions sur une famille */}
      <Sheet open={Boolean(menu)} onClose={() => setMenu(null)} title={menu?.nom}>
        <div className="menu">
          <Link to={`/f/${menu?.code}`} className="row" onClick={() => setMenu(null)}><Icon name="tree" />Ouvrir et compléter l'arbre</Link>
          <button type="button" className="row" onClick={() => { setSharing(menu); setMenu(null) }}><Icon name="share" />Partager le code</button>
          <Link to={`/f/${menu?.code}/stats`} className="row" onClick={() => setMenu(null)}><Icon name="chart" />Chiffres de la famille</Link>
          <button type="button" className="row" onClick={() => { setEditing(menu); setMenu(null) }}><Icon name="pencil" />Renommer</button>
          <button type="button" className="row" onClick={() => { setConfirm({ type: 'code', family: menu }); setMenu(null) }}><Icon name="refresh" />Changer le code</button>
          <button type="button" className="row danger" onClick={() => { setConfirm({ type: 'delete', family: menu }); setMenu(null) }}><Icon name="trash" />Supprimer la famille</button>
        </div>
      </Sheet>

      {/* Partage */}
      <Sheet
        open={Boolean(sharing)}
        onClose={() => setSharing(null)}
        title={`Partager ${sharing?.nom || ''}`}
        footer={
          <>
            <button className="btn btn-outline" type="button" onClick={() => copyLink(sharing)}><Icon name="copy" size={18} />Copier le lien</button>
            <button className="btn btn-primary" type="button" onClick={() => nativeShare(sharing)}><Icon name="share" size={18} />Envoyer</button>
          </>
        }
      >
        <div className="share-box">
          <div className="share-code">{formatCode(sharing?.code)}</div>
          <div className="share-url">{sharing && shareUrl(sharing.code)}</div>
        </div>
        <p className="muted">Envoyez le lien, ou dictez le code : il suffit de l'entrer sur l'accueil de Fianakaviana.</p>
      </Sheet>

      <FamilyForm family={editing} onClose={() => setEditing(null)} onSaved={(f, created) => {
        setEditing(null)
        load()
        toast(created ? `Famille ${f.nom} créée` : 'Famille renommée')
        if (created) setSharing(f)
      }} />

      <Sheet
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={confirm?.type === 'delete' ? 'Supprimer la famille ?' : 'Changer le code ?'}
        footer={
          <>
            <button className="btn btn-outline" type="button" onClick={() => setConfirm(null)}>Annuler</button>
            <button className={`btn ${confirm?.type === 'delete' ? 'btn-danger' : 'btn-primary'}`} type="button" onClick={runConfirm}>
              {confirm?.type === 'delete' ? 'Supprimer' : 'Changer le code'}
            </button>
          </>
        }
      >
        {confirm?.type === 'delete' ? (
          <p>La famille <strong>{confirm.family.nom}</strong> et ses {plural(confirm.family.membersCount, 'personne')} seront supprimées définitivement.</p>
        ) : (
          <p>L'ancien code <strong className="mono">{formatCode(confirm?.family.code)}</strong> et l'ancien lien cesseront de fonctionner. Il faudra envoyer le nouveau code aux membres.</p>
        )}
      </Sheet>
    </>
  )
}

function FamilyForm({ family, onClose, onSaved }) {
  const isNew = family && !family.id
  const [nom, setNom] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (family) { setNom(family.nom || ''); setDescription(family.description || ''); setError('') }
  }, [family])

  async function submit(e) {
    e.preventDefault()
    if (!nom.trim()) { setError('Le nom de la famille est obligatoire.'); return }
    setBusy(true)
    try {
      const saved = isNew ? await api.createFamily({ nom, description }) : await api.updateFamily(family.id, { nom, description })
      onSaved(saved, isNew)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={Boolean(family)}
      onClose={onClose}
      title={isNew ? 'Nouvelle famille' : 'Renommer la famille'}
      footer={
        <>
          <button className="btn btn-outline" type="button" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" type="submit" form="family-form" disabled={busy}>{isNew ? 'Créer' : 'Enregistrer'}</button>
        </>
      }
    >
      <form id="family-form" onSubmit={submit}>
        {error && <div className="alert" role="alert">{error}</div>}
        <div className="field">
          <label className="label" htmlFor="fam-nom">Nom de la famille</label>
          <input id="fam-nom" className="input" value={nom} onChange={(e) => setNom(e.target.value)} autoCapitalize="words" required />
        </div>
        <div className="field">
          <label className="label" htmlFor="fam-desc">Description</label>
          <textarea id="fam-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Origine, région, ce qui unit la famille" />
          <span className="hint">Visible par les membres sur l'accueil.</span>
        </div>
      </form>
    </Sheet>
  )
}
