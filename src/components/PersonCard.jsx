import { memo } from 'react'
import { fullName, initials, nameParts } from '../lib/format'
import { ageOf } from '../lib/genealogy'

const year = (iso) => (iso ? iso.slice(0, 4) : '')

/** Fiche d'une personne dans l'arbre : prénom, nom, années. */
function PersonCard({ person, x, y, selected, onSelect, onPhoto }) {
  const died = year(person.dateDeces)
  const born = year(person.dateNaissance)
  const gone = Boolean(person.decede || person.dateDeces)
  const { first, last } = nameParts(person)
  const years = gone ? `${born || '?'} – ${died || '?'}` : born || '?'
  const age = gone ? null : ageOf(person)

  return (
    <button
      type="button"
      className={`pcard g-${person.genre} ${gone ? 'gone' : ''} ${selected ? 'selected' : ''}`}
      style={{ left: x, top: y }}
      aria-label={`Voir ${fullName(person)}`}
      aria-pressed={selected}
      data-person={person.id}
      onClick={() => onSelect(person.id)}
    >
      <span
        className="pcard-photo"
        {...(person.photo && onPhoto ? { 'data-zoom': '', onClick: (e) => { e.stopPropagation(); onPhoto(person) } } : {})}
      >
        {person.photo ? <img src={person.photo} alt="" draggable="false" /> : initials(person)}
      </span>
      <span className="pcard-body">
        <span className="pcard-first">
          <span>{first}</span>
          {gone && <span className="pcard-dagger" aria-label="Décédé(e)">†</span>}
        </span>
        {last && <span className="pcard-last">{last}</span>}
        <span className="pcard-life">
          <span className="mono">{years}</span>
          {age !== null && <span>{age} ans</span>}
        </span>
      </span>
    </button>
  )
}

export default memo(PersonCard)
