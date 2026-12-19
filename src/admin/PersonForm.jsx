import { useEffect, useMemo, useState } from 'react'
import Sheet from '../components/Sheet'
import Segmented from '../components/Segmented'
import DateField from '../components/DateField'
import PersonPicker from '../components/PersonPicker'
import Icon from '../components/Icon'
import { preparePhoto } from '../lib/photo'
import { fullName } from '../lib/format'
import { addressOf, childrenOf, indexById } from '../lib/genealogy'

const empty = {
  prenom: '', nom: '', genre: 'M', photo: null, dateNaissance: '', dateDeces: '',
  telephone: '', adresse: '', pereId: null, mereId: null, conjointIds: [], childrenIds: []
}

/** Formulaire complet : identité, photo, coordonnées et toutes les relations. */
export default function PersonForm({ open, onClose, persons, person, presets, onSubmit }) {
  const [form, setForm] = useState(empty)
  const [deceased, setDeceased] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    let next = { ...empty }
    if (person) {
      next = {
        ...next,
        ...person,
        dateNaissance: person.dateNaissance || '',
        dateDeces: person.dateDeces || '',
        conjointIds: [...(person.conjointIds || [])],
        childrenIds: childrenOf(persons, person.id).map((c) => c.id)
      }
    }
    next = { ...next, ...(presets || {}) }
    next.dateNaissance ||= ''
    next.dateDeces ||= ''
    setForm(next)
    setDeceased(Boolean(next.decede || next.dateDeces))
  }, [open, person, presets]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const others = useMemo(() => persons.filter((p) => p.id !== person?.id), [persons, person])
  const men = useMemo(() => others.filter((p) => p.genre === 'M'), [others])
  const women = useMemo(() => others.filter((p) => p.genre === 'F'), [others])

  const parentAddress = useMemo(() => {
    const byId = indexById(persons)
    return addressOf(byId, { id: '', pereId: form.pereId, mereId: form.mereId }).adresse
  }, [persons, form.pereId, form.mereId])

  async function onPhoto(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try { set(await preparePhoto(file)) } catch (err) { setError(err.message) }
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!form.nom.trim()) { setError('Le nom est obligatoire.'); return }
    const dateDeces = deceased ? form.dateDeces || null : null
    if (form.dateNaissance && dateDeces && dateDeces < form.dateNaissance) {
      setError('La date de décès ne peut pas précéder la date de naissance.'); return
    }
    setSaving(true)
    try {
      const { id, ...rest } = form // eslint-disable-line no-unused-vars
      await onSubmit({ ...rest, dateNaissance: form.dateNaissance || null, decede: deceased, dateDeces }, person?.id || null)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const initials = `${(form.nom || '?')[0]}${(form.prenom || '')[0] || ''}`.toUpperCase()

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={person ? `Modifier ${fullName(person)}` : 'Nouvelle personne'}
      footer={
        <>
          <button className="btn btn-outline" type="button" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" type="submit" form="person-form" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
        </>
      }
    >
      <form id="person-form" onSubmit={submit}>
        {error && <div className="alert" role="alert">{error}</div>}

        <div className="photo-picker">
          <span className={`avatar xl g-${form.genre}`}>{form.photo ? <img src={form.photo} alt="Photo choisie" /> : initials}</span>
          <div style={{ display: 'grid', gap: 6 }}>
            <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
              <Icon name="camera" size={18} /> {form.photo ? 'Changer la photo' : 'Ajouter une photo'}
              <input type="file" accept="image/*" className="visually-hidden" onChange={onPhoto} />
            </label>
            {form.photo && <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ photo: null, photoHD: null })}>Retirer la photo</button>}
          </div>
        </div>

        <div className="field">
          <span className="label">Genre</span>
          <Segmented label="Genre" value={form.genre} onChange={(genre) => set({ genre })} options={[{ value: 'M', label: 'Homme' }, { value: 'F', label: 'Femme' }]} />
        </div>
        <div className="field">
          <label className="label" htmlFor="pf-nom">Nom</label>
          <input id="pf-nom" className="input" value={form.nom} onChange={(e) => set({ nom: e.target.value })} autoCapitalize="words" required data-autofocus={!form.nom ? '' : undefined} />
        </div>
        <div className="field">
          <label className="label" htmlFor="pf-prenom">Prénom <span className="hint">(facultatif)</span></label>
          <input id="pf-prenom" className="input" value={form.prenom} onChange={(e) => set({ prenom: e.target.value })} autoCapitalize="words" data-autofocus={form.nom ? '' : undefined} />
        </div>
        <div className="field">
          <label className="label" htmlFor="pf-naissance">Date de naissance</label>
          <DateField id="pf-naissance" value={form.dateNaissance} onChange={(dateNaissance) => set({ dateNaissance })} />
        </div>
        <label className="switch-row">
          <span className="label">Personne décédée</span>
          <input type="checkbox" className="visually-hidden" checked={deceased} onChange={(e) => setDeceased(e.target.checked)} />
          <span className="switch" aria-hidden="true" />
        </label>
        {deceased && (
          <div className="field">
            <label className="label" htmlFor="pf-deces">Date de décès <span className="hint">(facultatif)</span></label>
            <DateField id="pf-deces" value={form.dateDeces} onChange={(dateDeces) => set({ dateDeces })} />
          </div>
        )}

        <div className="form-section">
          <h3>Coordonnées</h3>
          <div className="field">
            <label className="label" htmlFor="pf-tel">Téléphone</label>
            <input id="pf-tel" className="input" type="tel" inputMode="tel" autoComplete="tel" value={form.telephone} onChange={(e) => set({ telephone: e.target.value })} />
          </div>
          <div className="field">
            <label className="label" htmlFor="pf-adresse">Adresse</label>
            <input id="pf-adresse" className="input" autoComplete="street-address" value={form.adresse} placeholder={parentAddress ? `Adresse des parents : ${parentAddress}` : undefined} onChange={(e) => set({ adresse: e.target.value })} />
            {parentAddress && <span className="hint">{form.adresse ? 'Adresse différente de celle des parents.' : 'Laissez vide pour reprendre l\'adresse des parents.'}</span>}
          </div>
        </div>

        <div className="form-section">
          <h3>Relations</h3>
          <div className="field">
            <label className="label" htmlFor="pf-pere">Père</label>
            <PersonPicker id="pf-pere" persons={men} value={form.pereId} onChange={(pereId) => set({ pereId })} placeholder="Rechercher le père" />
          </div>
          <div className="field">
            <label className="label" htmlFor="pf-mere">Mère</label>
            <PersonPicker id="pf-mere" persons={women} value={form.mereId} onChange={(mereId) => set({ mereId })} placeholder="Rechercher la mère" />
          </div>
          <div className="field">
            <label className="label" htmlFor="pf-conjoints">Conjoint(s)</label>
            <PersonPicker id="pf-conjoints" multiple persons={others} value={form.conjointIds} onChange={(conjointIds) => set({ conjointIds })} placeholder="Ajouter un(e) conjoint(e)" />
          </div>
          <div className="field">
            <label className="label" htmlFor="pf-enfants">Enfants</label>
            <PersonPicker id="pf-enfants" multiple persons={others} value={form.childrenIds} onChange={(childrenIds) => set({ childrenIds })} placeholder="Ajouter un enfant" />
            <span className="hint">Cette personne deviendra leur {form.genre === 'F' ? 'mère' : 'père'}.</span>
          </div>
        </div>
      </form>
    </Sheet>
  )
}
