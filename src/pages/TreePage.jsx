import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import TreeCanvas from '../components/TreeCanvas'
import SearchPerson from '../components/SearchPerson'
import PersonProfile from '../components/PersonProfile'
import Sheet from '../components/Sheet'
import Icon from '../components/Icon'
import { toast } from '../components/Toast'
import QuickAdd from '../admin/QuickAdd'
import PersonForm from '../admin/PersonForm'
import LinkSheet from '../admin/LinkSheet'
import { storage } from '../lib/store'
import { useFamilyContext } from './FamilyLayout'
import { useSession } from '../lib/session'
import { useIsDesktop } from '../lib/useMedia'
import { api } from '../lib/api'
import { fullName, shortName } from '../lib/format'
import { indexById, visibleSetFor } from '../lib/genealogy'

const FILTERS = { descendants: 'Descendants de', ancestors: 'Ancêtres de', branch: 'Branche de' }

export default function TreePage() {
  const { family, reload } = useFamilyContext()
  const { isAdmin } = useSession()
  const desktop = useIsDesktop()
  const [params, setParams] = useSearchParams()
  const canvas = useRef(null)
  const persons = family.persons
  const byId = useMemo(() => indexById(persons), [persons])

  const [selectedId, setSelectedId] = useState(null)
  const [filter, setFilter] = useState({ mode: 'full', focusId: null })
  const [quick, setQuick] = useState({ open: false, relation: null })
  const [form, setForm] = useState({ open: false, person: null, presets: null })
  const [deleting, setDeleting] = useState(null)
  const [link, setLink] = useState(null) // fiche déposée sur une autre : { sourceId, targetId }

  // astuce montrée une seule fois à l'administrateur
  useEffect(() => {
    if (!isAdmin || persons.length < 2 || storage.read('fianakaviana.astuce-glisser', false)) return
    storage.write('fianakaviana.astuce-glisser', true)
    toast('Astuce : glissez une fiche sur une autre pour les relier', 'branch')
  }, [isAdmin, persons.length])

  const onDropPerson = useCallback((sourceId, targetId) => setLink({ sourceId, targetId }), [])

  async function confirmLink(source, changes) {
    const { id, hd, ...rest } = source // eslint-disable-line no-unused-vars
    try {
      await api.updatePerson(family.id, id, { ...rest, ...changes })
      setLink(null)
      await reload()
      toast('Lien enregistré')
      setTimeout(() => canvas.current?.centerOn(id, null), 120)
    } catch (e) {
      toast(e.message, 'x')
    }
  }

  const selected = selectedId ? byId.get(selectedId) : null
  const focus = filter.focusId ? byId.get(filter.focusId) : null

  // bureau : le panneau latéral masque la droite, la carte se place au milieu de la partie visible
  const anchorX = useCallback(() => {
    if (!desktop) return 0.5
    const w = document.querySelector('.tree-screen')?.clientWidth || window.innerWidth
    return (w - 432) / 2 / w
  }, [desktop])

  // téléphone : la fiche couvre l'écran jusque sous la recherche (et le filtre actif) ;
  // la personne est donc centrée dans l'arbre complet, visible dès qu'on referme la fiche
  const anchor = useCallback(() => 0.5, [])

  useLayoutEffect(() => {
    if (!selectedId) return
    const top = document.querySelector('.tree-float-top')?.getBoundingClientRect().bottom
    if (top) document.documentElement.style.setProperty('--sheet-top', `${Math.round(top + 10)}px`)
  }, [selectedId, filter.mode, filter.focusId])

  const select = useCallback((id, recenter = !desktop) => {
    setSelectedId(id)
    if (recenter) requestAnimationFrame(() => canvas.current?.centerOn(id, null, anchor(), anchorX()))
  }, [desktop, anchor, anchorX])

  // lien direct depuis les anniversaires : ?p=<id>
  useEffect(() => {
    const p = params.get('p')
    if (p && byId.has(p)) {
      setTimeout(() => {
        setSelectedId(p)
        canvas.current?.centerOn(p, 0.95, anchor(), anchorX())
      }, 60)
      setParams({}, { replace: true })
    }
  }, [params, byId, setParams, anchor, anchorX])

  function goto(id) {
    if (!visibleSetFor(persons, filter.mode, filter.focusId).has(id)) setFilter({ mode: 'full', focusId: null })
    select(id, true)
  }

  function applyFilter(mode) {
    setFilter({ mode, focusId: selectedId })
    if (!desktop) setSelectedId(null)
  }

  async function onSubmitForm(payload, pid) {
    const saved = pid ? await api.updatePerson(family.id, pid, payload) : await api.createPerson(family.id, payload)
    await reload()
    toast(pid ? 'Modifications enregistrées' : `${shortName(saved)} a été ajouté${saved.genre === 'F' ? 'e' : ''}`)
    setSelectedId(saved.id)
  }

  async function onQuickSaved(saved, keepOpen) {
    await reload()
    if (!keepOpen) setTimeout(() => select(saved.id, true), 120)
  }

  async function confirmDelete() {
    const p = deleting
    try {
      await api.deletePerson(family.id, p.id)
      setDeleting(null)
      setSelectedId(null)
      if (filter.focusId === p.id) setFilter({ mode: 'full', focusId: null })
      await reload()
      toast(`${fullName(p)} a été retiré${p.genre === 'F' ? 'e' : ''} de l'arbre`)
    } catch (e) {
      toast(e.message, 'x')
    }
  }

  const openQuick = (type) => setQuick({ open: true, relation: { type, of: selectedId } })

  return (
    <main className={`tree-screen ${selected ? 'has-panel' : ''}`}>
      {persons.length ? (
        <TreeCanvas
          ref={canvas}
          persons={persons}
          mode={filter.mode}
          focusId={filter.focusId}
          selectedId={selectedId}
          onSelect={(id) => select(id)}
          onBackground={() => setSelectedId(null)}
          canDrag={isAdmin}
          onDropPerson={onDropPerson}
        />
      ) : (
        <div className="empty" style={{ paddingTop: '22vh' }}>
          <h3>L'arbre est encore vide</h3>
          <p>{isAdmin ? 'Commencez par la personne la plus ancienne que vous connaissez.' : 'La famille n\'a encore ajouté personne.'}</p>
          {isAdmin && (
            <button className="btn btn-primary" type="button" style={{ marginTop: 20 }} onClick={() => setQuick({ open: true, relation: null })}>
              <Icon name="plus" size={20} />Ajouter la première personne
            </button>
          )}
        </div>
      )}

      {persons.length > 0 && (
        <div className="tree-float-top">
          <SearchPerson persons={persons} onSelect={goto} />
          <AnimatePresence>
            {focus && (
              <motion.span className="chip" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                {FILTERS[filter.mode]} {shortName(focus)}
                <button type="button" aria-label="Revenir à l'arbre complet" onClick={() => setFilter({ mode: 'full', focusId: null })}>
                  <Icon name="x" size={16} />
                </button>
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      )}

      {persons.length > 0 && (
        <div className="tree-zoom">
          <button className="icon-btn on-float" type="button" aria-label="Zoomer" onClick={() => canvas.current?.zoomBy(1.25)}><Icon name="zoom-in" /></button>
          <button className="icon-btn on-float" type="button" aria-label="Dézoomer" onClick={() => canvas.current?.zoomBy(0.8)}><Icon name="zoom-out" /></button>
          <button className="icon-btn on-float" type="button" aria-label="Voir tout l'arbre" onClick={() => canvas.current?.fit(false)}><Icon name="maximize" /></button>
          {desktop && <button className="icon-btn on-float" type="button" aria-label="Imprimer l'arbre" onClick={() => canvas.current?.print()}><Icon name="printer" /></button>}
        </div>
      )}

      <AnimatePresence>
        {isAdmin && persons.length > 0 && (desktop || !selected) && (
          <motion.button
            className="fab"
            type="button"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => (selected ? openQuick('child') : setQuick({ open: true, relation: null }))}
          >
            <Icon name="plus" size={22} strokeWidth={2.2} />
            {selected ? `Enfant de ${shortName(selected)}` : 'Ajouter une personne'}
          </motion.button>
        )}
      </AnimatePresence>

      <Sheet open={Boolean(selected)} onClose={() => setSelectedId(null)} variant="side" modal={false} title="" label={selected ? fullName(selected) : ''}>
        {selected && (
          <PersonProfile
            person={selected}
            persons={persons}
            isAdmin={isAdmin}
            onGoto={goto}
            onRecenter={() => canvas.current?.centerOn(selected.id, 1, anchor(), anchorX())}
            onFilter={applyFilter}
            onQuickAdd={openQuick}
            onEdit={() => setForm({ open: true, person: selected, presets: null })}
            onDelete={() => setDeleting(selected)}
          />
        )}
      </Sheet>

      {isAdmin && (
        <>
          <LinkSheet link={link} persons={persons} onClose={() => setLink(null)} onConfirm={confirmLink} />
          <QuickAdd
            open={quick.open}
            relation={quick.relation}
            family={family}
            onClose={() => setQuick((q) => ({ ...q, open: false }))}
            onSaved={onQuickSaved}
            onMore={(presets) => {
              setQuick((q) => ({ ...q, open: false }))
              setForm({ open: true, person: null, presets })
            }}
          />
          <PersonForm
            open={form.open}
            persons={persons}
            person={form.person}
            presets={form.presets}
            onClose={() => setForm((f) => ({ ...f, open: false }))}
            onSubmit={onSubmitForm}
          />
          <Sheet
            open={Boolean(deleting)}
            onClose={() => setDeleting(null)}
            title="Supprimer cette personne ?"
            footer={
              <>
                <button className="btn btn-outline" type="button" onClick={() => setDeleting(null)}>Annuler</button>
                <button className="btn btn-danger" type="button" onClick={confirmDelete}>Supprimer</button>
              </>
            }
          >
            <p style={{ fontSize: 16 }}>
              <strong>{fullName(deleting)}</strong> sera retiré{deleting?.genre === 'F' ? 'e' : ''} de l'arbre.
              Ses liens avec ses parents, conjoints et enfants seront détachés. Cette action est définitive.
            </p>
          </Sheet>
        </>
      )}
    </main>
  )
}
