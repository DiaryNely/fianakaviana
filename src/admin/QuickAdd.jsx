import { useEffect, useMemo, useRef, useState } from 'react'
import Sheet from '../components/Sheet'
import Segmented from '../components/Segmented'
import DateField from '../components/DateField'
import Avatar from '../components/Avatar'
import Icon from '../components/Icon'
import { toast } from '../components/Toast'
import { api } from '../lib/api'
import { fullName, shortName } from '../lib/format'
import { indexById } from '../lib/genealogy'

const TITLES = { child: 'Ajouter un enfant', spouse: 'Ajouter un(e) conjoint(e)', parent: 'Ajouter un parent', none: 'Ajouter une personne' }

/**
 * Ajout rapide : le strict nécessaire (prénom, nom, genre, dates), la relation déjà reliée.
 * « Ajouter et continuer » permet d'enchaîner plusieurs enfants sans refermer.
 */
export default function QuickAdd({ open, onClose, family, relation, onSaved, onMore }) {
  const persons = family?.persons || []
  const byId = useMemo(() => indexById(persons), [persons])
  const type = relation?.type || 'none'
  const of = relation?.of ? byId.get(relation.of) : null

  const spouses = useMemo(() => (of?.conjointIds || []).map((id) => byId.get(id)).filter(Boolean), [of, byId])
  const otherParent = of && type === 'parent' ? byId.get(of.pereId) || byId.get(of.mereId) : null

  const blank = () => ({
    prenom: '',
    nom: type === 'child' && of ? of.nom : '',
    genre: type === 'spouse' && of ? (of.genre === 'M' ? 'F' : 'M') : type === 'parent' && of ? (of.pereId ? 'F' : 'M') : 'M',
    dateNaissance: '',
    deceased: false,
    dateDeces: '',
    coParent: type === 'child' && spouses.length === 1 ? spouses[0].id : null,
    coupleWithOther: true
  })

  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const first = useRef(null)
  const [formKey, setFormKey] = useState(0) // remet à zéro les champs date après « Ajouter et continuer »

  useEffect(() => { if (open) { setForm(blank()); setError('') } }, [open, relation]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  function payload() {
    const p = {
      prenom: form.prenom.trim(),
      nom: form.nom.trim(),
      genre: form.genre,
      dateNaissance: form.dateNaissance || null,
      decede: form.deceased,
      dateDeces: form.deceased ? form.dateDeces || null : null,
      conjointIds: []
    }
    if (type === 'child' && of) {
      p[of.genre === 'F' ? 'mereId' : 'pereId'] = of.id
      const co = byId.get(form.coParent)
      if (co) p[co.genre === 'F' ? 'mereId' : 'pereId'] = co.id
    }
    if (type === 'spouse' && of) p.conjointIds = [of.id]
    if (type === 'parent' && of) {
      p.childrenIds = [of.id]
      if (otherParent && form.coupleWithOther) p.conjointIds = [otherParent.id]
    }
    return p
  }

  async function save(keepOpen) {
    setError('')
    if (!form.nom.trim()) { setError('Le nom est obligatoire.'); return }
    if (form.deceased && form.dateDeces && form.dateNaissance && form.dateDeces < form.dateNaissance) {
      setError('La date de décès ne peut pas précéder la date de naissance.'); return
    }
    setSaving(true)
    try {
      const saved = await api.createPerson(family.id, payload())
      toast(`${shortName(saved)} a été ajouté${saved.genre === 'F' ? 'e' : ''}`)
      await onSaved?.(saved, keepOpen)
      if (keepOpen) {
        setForm((f) => ({ ...blank(), nom: f.nom, coParent: f.coParent }))
        setFormKey((k) => k + 1)
        first.current?.focus()
      } else onClose()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const parentTaken = type === 'parent' && of ? { M: Boolean(of.pereId), F: Boolean(of.mereId) } : null

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={TITLES[type]}
      footer={
        <>
          {type === 'child' && (
            <button className="btn btn-outline" type="button" disabled={saving} onClick={() => save(true)}>Ajouter et continuer</button>
          )}
          <button className="btn btn-primary" type="submit" form="quick-add" disabled={saving}>
            {saving ? 'Ajout…' : 'Ajouter'}
          </button>
        </>
      }
    >
      <form id="quick-add" onSubmit={(e) => { e.preventDefault(); save(false) }}>
        {of && (
          <div className="row" style={{ borderTop: '1px solid var(--line)', marginBottom: 16, cursor: 'default' }}>
            <Avatar person={of} size="sm" />
            <span className="row-main">
              <span className="row-sub">{{ child: 'Enfant de', spouse: 'Conjoint(e) de', parent: 'Parent de' }[type]}</span>
              <span className="row-title" style={{ display: 'block' }}>{fullName(of)}</span>
            </span>
          </div>
        )}

        {error && <div className="alert" role="alert">{error}</div>}

        {type === 'parent' ? (
          <div className="field">
            <span className="label">Lien</span>
            <Segmented
              label="Père ou mère"
              value={form.genre}
              onChange={(genre) => set({ genre })}
              options={[
                { value: 'M', label: parentTaken?.M ? 'Père (déjà renseigné)' : 'Père' },
                { value: 'F', label: parentTaken?.F ? 'Mère (déjà renseignée)' : 'Mère' }
              ]}
            />
          </div>
        ) : (
          <div className="field">
            <span className="label">Genre</span>
            <Segmented label="Genre" value={form.genre} onChange={(genre) => set({ genre })} options={[{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }]} />
          </div>
        )}

        <div className="field">
          <label className="label" htmlFor="qa-nom">Nom</label>
          <input id="qa-nom" className="input" value={form.nom} onChange={(e) => set({ nom: e.target.value })} autoComplete="off" autoCapitalize="words" required data-autofocus={!form.nom ? '' : undefined} />
        </div>
        <div className="field">
          <label className="label" htmlFor="qa-prenom">Prénom <span className="hint">(facultatif)</span></label>
          <input ref={first} id="qa-prenom" className="input" value={form.prenom} onChange={(e) => set({ prenom: e.target.value })} autoComplete="off" autoCapitalize="words" data-autofocus={form.nom ? '' : undefined} />
        </div>
        <div className="field">
          <label className="label" htmlFor="qa-naissance">Date de naissance</label>
          <DateField key={formKey} id="qa-naissance" value={form.dateNaissance} onChange={(dateNaissance) => set({ dateNaissance })} />
        </div>

        <label className="switch-row">
          <span className="label">Personne décédée</span>
          <input type="checkbox" className="visually-hidden" checked={form.deceased} onChange={(e) => set({ deceased: e.target.checked })} />
          <span className="switch" aria-hidden="true" />
        </label>
        {form.deceased && (
          <div className="field">
            <label className="label" htmlFor="qa-deces">Date de décès <span className="hint">(facultatif)</span></label>
            <DateField key={formKey} id="qa-deces" value={form.dateDeces} onChange={(dateDeces) => set({ dateDeces })} />
          </div>
        )}

        {type === 'child' && spouses.length > 0 && (
          <div className="field">
            <span className="label">Autre parent</span>
            <Segmented
              label="Autre parent"
              value={form.coParent || ''}
              onChange={(coParent) => set({ coParent: coParent || null })}
              options={[...spouses.map((s) => ({ value: s.id, label: shortName(s) })), { value: '', label: 'Aucun' }]}
            />
          </div>
        )}

        {type === 'parent' && otherParent && (
          <label className="switch-row">
            <span>
              <span className="label" style={{ display: 'block' }}>En couple avec {fullName(otherParent)}</span>
              <span className="hint">Relie les deux parents par une union.</span>
            </span>
            <input type="checkbox" className="visually-hidden" checked={form.coupleWithOther} onChange={(e) => set({ coupleWithOther: e.target.checked })} />
            <span className="switch" aria-hidden="true" />
          </label>
        )}

        <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 8 }} onClick={() => onMore?.(payload())}>
          <Icon name="plus" size={20} />Ajouter une photo, un téléphone, une adresse
        </button>
      </form>
    </Sheet>
  )
}
