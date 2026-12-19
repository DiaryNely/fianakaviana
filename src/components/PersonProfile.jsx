import { useMemo } from 'react'
import Icon from './Icon'
import Avatar from './Avatar'
import { fullName, formatDate, lifespan, nameParts } from '../lib/format'
import { indexById, childrenOf, parentsOf, ageOf, addressOf } from '../lib/genealogy'

/** Fiche d'une personne : identité, état civil, proches, actions. */
export default function PersonProfile({ person, persons, isAdmin, onGoto, onFilter, onRecenter, onQuickAdd, onEdit, onDelete }) {
  const byId = useMemo(() => indexById(persons), [persons])
  const parents = parentsOf(byId, person)
  const { first, last } = nameParts(person)
  const adresse = addressOf(byId, person)
  const spouses = (person.conjointIds || []).map((id) => byId.get(id)).filter(Boolean)
  const children = childrenOf(persons, person.id).sort((a, b) => String(a.dateNaissance || '').localeCompare(String(b.dateNaissance || '')))
  const age = ageOf(person)
  const e = person.genre === 'F' ? 'e' : ''
  const gone = Boolean(person.decede || person.dateDeces)
  const status = gone
    ? (age !== null ? `Décédé${e} à ${age} ans` : `Décédé${e}`)
    : (age !== null ? `${age} ans` : 'En vie')

  const groups = [
    { title: 'Parents', list: parents },
    { title: spouses.length > 1 ? 'Conjoints' : 'Conjoint(e)', list: spouses },
    { title: 'Enfants', list: children }
  ]

  return (
    <div className="profile">
      <header className="profile-head">
        <Avatar person={person} className="portrait" zoomable />
        <div className="profile-id">
          <h2 className="profile-first">
            {first}
            {gone && <span className="dagger" aria-label="Décédé(e)"> †</span>}
          </h2>
          {last && <p className="profile-last">{last}</p>}
          <p className="profile-status"><i className={`mark ${gone ? 'gone' : ''}`} aria-hidden="true" />{status}</p>
        </div>
      </header>

      <dl className="facts">
        <div><dt>Naissance</dt><dd>{formatDate(person.dateNaissance) || 'Inconnue'}</dd></div>
        {gone && <div><dt>Décès</dt><dd>{formatDate(person.dateDeces) || 'Date inconnue'}</dd></div>}
        {person.telephone && (
          <div><dt>Téléphone</dt><dd><a href={`tel:${person.telephone.replace(/\s/g, '')}`}>{person.telephone}</a></dd></div>
        )}
        {adresse.adresse && <div><dt>Adresse</dt><dd>{adresse.adresse}{adresse.heritee && <span className="hint"> (celle des parents)</span>}</dd></div>}
      </dl>

      {groups.map((g) => g.list.length > 0 && (
        <section key={g.title} className="p-section">
          <div className="p-section-head">
            <h3>{g.title}</h3>
            <span className="p-count mono">{g.list.length}</span>
          </div>
          {g.list.map((p) => (
            <button key={p.id} type="button" className="p-row" onClick={() => onGoto(p.id)}>
              <Avatar person={p} size="sm" className="block" />
              <span className="p-name">{fullName(p)}</span>
              <span className="p-years mono">{lifespan(p)}</span>
            </button>
          ))}
        </section>
      ))}

      <section className="p-section">
        <div className="p-section-head"><h3>Dans l'arbre</h3></div>
        <div className="actions-grid">
          <button className="btn btn-outline btn-sm" type="button" onClick={onRecenter}><Icon name="crosshair" size={17} />Recentrer</button>
          <button className="btn btn-outline btn-sm" type="button" onClick={() => onFilter('branch')}><Icon name="branch" size={17} />Sa branche</button>
          <button className="btn btn-outline btn-sm" type="button" onClick={() => onFilter('ancestors')}><Icon name="arrow-up" size={17} />Ancêtres</button>
          <button className="btn btn-outline btn-sm" type="button" onClick={() => onFilter('descendants')}><Icon name="arrow-down" size={17} />Descendants</button>
        </div>
      </section>

      {isAdmin && (
        <section className="p-section">
          <div className="p-section-head"><h3>Ajouter un proche</h3></div>
          <div className="quick-add">
            <button className="btn btn-outline" type="button" onClick={() => onQuickAdd('child')}><Icon name="user-plus" size={20} />Enfant</button>
            <button className="btn btn-outline" type="button" onClick={() => onQuickAdd('spouse')}><Icon name="heart" size={20} />Conjoint(e)</button>
            <button className="btn btn-outline" type="button" onClick={() => onQuickAdd('parent')} disabled={Boolean(person.pereId && person.mereId)}>
              <Icon name="arrow-up" size={20} />Parent
            </button>
          </div>
          <div className="p-admin">
            <button className="btn btn-primary" type="button" onClick={onEdit}><Icon name="pencil" size={18} />Modifier la fiche</button>
            <button className="btn btn-danger-ghost" type="button" onClick={onDelete}><Icon name="trash" size={18} />Supprimer cette personne</button>
          </div>
        </section>
      )}
    </div>
  )
}
