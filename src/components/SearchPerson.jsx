import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import Icon from './Icon'
import Avatar from './Avatar'
import { searchPersons } from '../lib/genealogy'
import { fullName, lifespan } from '../lib/format'

/** Recherche flottante au-dessus de l'arbre. */
export default function SearchPerson({ persons, onSelect }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const results = useMemo(() => searchPersons(persons, query, 8), [persons, query])

  useEffect(() => setActive(0), [query])

  function choose(p) {
    if (!p) return
    onSelect(p.id)
    setQuery('')
    setOpen(false)
    document.activeElement?.blur()
  }

  function onKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    if (e.key === 'Enter') { e.preventDefault(); choose(results[active]) }
    if (e.key === 'Escape') { setOpen(false); e.currentTarget.blur() }
  }

  const showList = open && query.trim()

  return (
    <div className="search" role="search">
      <label className="search-field">
        <Icon name="search" size={20} />
        <input
          type="search"
          value={query}
          placeholder="Rechercher une personne"
          aria-label="Rechercher une personne par nom ou prénom"
          autoComplete="off"
          onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKey}
        />
        {query && (
          <button className="icon-btn" type="button" aria-label="Effacer" onMouseDown={(e) => e.preventDefault()} onClick={() => setQuery('')}>
            <Icon name="x" size={18} />
          </button>
        )}
      </label>
      <AnimatePresence>
        {showList && (
          <motion.div
            className="search-results"
            role="listbox"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
          >
            {results.map((p, i) => (
              <button
                key={p.id}
                type="button"
                role="option"
                aria-selected={i === active}
                className={`row ${i === active ? 'active' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => setActive(i)}
                onClick={() => choose(p)}
              >
                <Avatar person={p} size="sm" />
                <span className="row-main">
                  <span className="row-title">{fullName(p)}</span>
                  <span className="row-sub mono" style={{ display: 'block' }}>{lifespan(p)}</span>
                </span>
              </button>
            ))}
            {!results.length && <p className="empty" style={{ padding: 16 }}>Personne ne correspond à « {query} ».</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
