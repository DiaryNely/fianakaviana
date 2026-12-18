import { useMemo, useState } from 'react'
import Icon from './Icon'
import Avatar from './Avatar'
import { foldText } from '../lib/genealogy'
import { fullName, lifespan } from '../lib/format'

/** Choix d'une ou plusieurs personnes : puces + recherche intégrée. */
export default function PersonPicker({ id, persons, value, onChange, multiple = false, placeholder }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const selected = multiple ? value || [] : value ? [value] : []
  const chosen = selected.map((sid) => persons.find((p) => p.id === sid)).filter(Boolean)

  const results = useMemo(() => {
    const q = foldText(query).trim()
    return persons
      .filter((p) => !selected.includes(p.id))
      .filter((p) => !q || foldText(`${p.prenom} ${p.nom}`).includes(q) || foldText(`${p.nom} ${p.prenom}`).includes(q))
      .slice(0, 30)
  }, [persons, query, selected])

  function add(p) {
    onChange(multiple ? [...selected, p.id] : p.id)
    setQuery('')
    if (!multiple) setOpen(false)
  }
  const remove = (pid) => onChange(multiple ? selected.filter((x) => x !== pid) : null)

  const canAdd = multiple || !chosen.length

  return (
    <div>
      {chosen.length > 0 && (
        <div className="picker-chips">
          {chosen.map((p) => (
            <span key={p.id} className="picker-chip">
              <Avatar person={p} />
              {fullName(p)}
              <button type="button" aria-label={`Retirer ${fullName(p)}`} onClick={() => remove(p.id)}>
                <Icon name="x" size={15} />
              </button>
            </span>
          ))}
        </div>
      )}
      {canAdd && (
        <>
          <input
            id={id}
            className="input"
            type="search"
            value={query}
            placeholder={placeholder}
            autoComplete="off"
            onFocus={() => setOpen(true)}
            onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
          />
          {open && (
            <div className="picker-list" role="listbox">
              {results.map((p) => (
                <button key={p.id} type="button" className="row" onClick={() => add(p)}>
                  <Avatar person={p} size="sm" />
                  <span className="row-main">
                    <span className="row-title">{fullName(p)}</span>
                    <span className="row-sub mono" style={{ display: 'block' }}>{lifespan(p)}</span>
                  </span>
                  <Icon name="plus" size={18} />
                </button>
              ))}
              {!results.length && <p className="empty" style={{ padding: 14 }}>Aucune personne trouvée.</p>}
            </div>
          )}
        </>
      )}
    </div>
  )
}
