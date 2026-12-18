import { useMemo } from 'react'
import Icon from './Icon'
import Avatar from './Avatar'
import { fullName, formatDate, lifespan } from '../lib/format'
import { indexById, childrenOf, parentsOf, ageOf } from '../lib/genealogy'

/** Contenu de la fiche d'une personne : identité, faits, proches, actions. */
export default function PersonProfile({ person, persons, isAdmin, onGoto, onFilter, onRecenter, onQuickAdd, onEdit, onDelete }) {
  const byId = useMemo(() => indexById(persons), [persons])
  const parents = parentsOf(byId, person)
  const spouses = (person.conjointIds || []).map((id) => byId.get(id)).filter(Boolean)
  const children = childrenOf(persons, person.id).sort((a, b) => String(a.dateNaissance || '').localeCompare(String(b.dateNaissance || '')))
  const age = ageOf(person)
  const e = person.genre === 'F' ? 'e' : ''
  const status = person.dateDeces
    ? (age !== null ? `Décédé${e} à ${age} ans` : `Décédé${e}`)
    : (age !== null ? `${age} ans` : 'En vie')

  const groups = [
    { title: 'Parents', list: parents },
    { title: spouses.length > 1 ? 'Conjoints' : 'Conjoint(e)', list: spouses },
    { title: children.length > 1 ? `Enfants (${children.length})` : 'Enfant', list: children }
  ]

  return (
    <>
      <header className="profile-head">
        <Avatar person={person} size="xl" />
        <div style={{ minWidth: 0 }}>
          <h2 className="profile-first">
            {person.prenom}
            {person.dateDeces && <span className="dagger" aria-label="Décédé(e)"> †</span>}
          </h2>
          <p className="profile-last">{person.nom}</p>
          <p className="profile-status">{status}</p>
        </div>
      </header>

      <dl className="facts">
        <div><dt>Naissance</dt><dd>{formatDate(person.dateNaissance) || 'Inconnue'}</dd></div>
        {person.dateDeces && <div><dt>Décès</dt><dd>{formatDate(person.dateDeces)}</dd></div>}
        {person.telephone && (
          <div><dt>Téléphone</dt><dd><a href={`tel:${person.telephone.replace(/\s/g, '')}`}>{person.telephone}</a></dd></div>
        )}
        {person.adresse && <div><dt>Adresse</dt><dd>{person.adresse}</dd></div>}
      </dl>

      {groups.map((g) => g.list.length > 0 && (
        <section key={g.title} className="section" style={{ marginTop: 24 }}>
          <h3 className="section-title" style={{ fontSize: 22, marginBottom: 6 }}>{g.title}</h3>
          <div>
            {g.list.map((p) => (
              <button key={p.id} type="button" className="row" onClick={() => onGoto(p.id)}>
                <Avatar person={p} size="sm" />
                <span className="row-main"><span className="row-title">{fullName(p)}</span></span>
                <span className="row-end mono" style={{ fontSize: 12.5 }}>{lifespan(p)}</span>
                <Icon name="chevron-right" size={18} style={{ color: 'var(--faint)' }} />
              </button>
            ))}
          </div>
        </section>
      ))}

      <section className="section" style={{ marginTop: 28 }}>
        <h3 className="section-title" style={{ fontSize: 22, marginBottom: 12 }}>Dans l'arbre</h3>
        <div className="actions-grid">
          <button className="btn btn-outline btn-sm" type="button" onClick={onRecenter}><Icon name="crosshair" size={17} />Recentrer</button>
          <button className="btn btn-outline btn-sm" type="button" onClick={() => onFilter('branch')}><Icon name="branch" size={17} />Sa branche</button>
          <button className="btn btn-outline btn-sm" type="button" onClick={() => onFilter('ancestors')}><Icon name="arrow-up" size={17} />Ancêtres</button>
          <button className="btn btn-outline btn-sm" type="button" onClick={() => onFilter('descendants')}><Icon name="arrow-down" size={17} />Descendants</button>
        </div>
      </section>

      {isAdmin && (
        <section className="section" style={{ marginTop: 28 }}>
          <h3 className="section-title" style={{ fontSize: 22, marginBottom: 12 }}>Ajouter un proche</h3>
          <div className="quick-add">
            <button className="btn btn-outline" type="button" onClick={() => onQuickAdd('child')}><Icon name="user-plus" size={20} />Enfant</button>
            <button className="btn btn-outline" type="button" onClick={() => onQuickAdd('spouse')}><Icon name="heart" size={20} />Conjoint(e)</button>
            <button className="btn btn-outline" type="button" onClick={() => onQuickAdd('parent')} disabled={Boolean(person.pereId && person.mereId)}>
              <Icon name="arrow-up" size={20} />Parent
            </button>
          </div>
          <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
            <button className="btn btn-primary" type="button" onClick={onEdit}><Icon name="pencil" size={18} />Modifier la fiche</button>
            <button className="btn btn-danger-ghost" type="button" onClick={onDelete}><Icon name="trash" size={18} />Supprimer cette personne</button>
          </div>
        </section>
      )}
    </>
  )
}
