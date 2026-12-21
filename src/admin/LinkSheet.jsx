import { useEffect, useMemo, useState } from 'react'
import Sheet from '../components/Sheet'
import Segmented from '../components/Segmented'
import Avatar from '../components/Avatar'
import { fullName } from '../lib/format'
import { ancestorsSet, indexById } from '../lib/genealogy'

const parentWord = (p) => (p.genre === 'F' ? 'mère' : 'père')
const field = (p) => (p.genre === 'F' ? 'mereId' : 'pereId')

/**
 * Confirmation après avoir déposé la fiche `source` sur la fiche `target` :
 * conjoint(e) ou enfant, avec ce que cela change exactement.
 */
export default function LinkSheet({ link, persons, onClose, onConfirm }) {
  const byId = useMemo(() => indexById(persons), [persons])
  const source = link ? byId.get(link.sourceId) : null
  const target = link ? byId.get(link.targetId) : null
  const [kind, setKind] = useState(null)
  const [coParent, setCoParent] = useState('')
  const [saving, setSaving] = useState(false)

  const info = useMemo(() => {
    if (!source || !target) return null
    const targetIsAbove = ancestorsSet(persons, source.id).has(target.id)
    const targetIsBelow = ancestorsSet(persons, target.id).has(source.id)
    const spouses = (target.conjointIds || []).map((id) => byId.get(id))
      .filter((p) => p && p.id !== source.id && p.genre !== target.genre)

    let noSpouse = null
    if ((source.conjointIds || []).includes(target.id)) noSpouse = 'Ils sont déjà conjoints.'
    else if (targetIsAbove || targetIsBelow) noSpouse = 'L\'un descend de l\'autre.'

    let noChild = null
    if (source[field(target)] === target.id) noChild = `${fullName(source)} est déjà son enfant.`
    else if (targetIsBelow) noChild = `${fullName(target)} descend de ${fullName(source)} : un enfant ne peut pas être le parent de son parent.`

    const siblings = (source.pereId && source.pereId === target.pereId) || (source.mereId && source.mereId === target.mereId)
    return { spouses, noSpouse, noChild, siblings }
  }, [source, target, persons, byId])

  useEffect(() => {
    if (!info) return
    setKind(info.noChild ? (info.noSpouse ? null : 'spouse') : info.noSpouse ? 'child' : null)
    setCoParent(info.spouses.length === 1 ? info.spouses[0].id : '')
    setSaving(false)
  }, [link]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!source || !target || !info) return <Sheet open={false} onClose={onClose} title="Relier" />

  const other = kind === 'child' ? byId.get(coParent) : null
  const changes = {}
  if (kind === 'spouse') changes.conjointIds = [...(source.conjointIds || []), target.id]
  if (kind === 'child') {
    changes[field(target)] = target.id
    if (other) changes[field(other)] = other.id
  }

  // parents actuels qui seraient remplacés
  const replaced = kind === 'child'
    ? ['pereId', 'mereId']
      .filter((f) => changes[f] && source[f] && source[f] !== changes[f] && byId.get(source[f]))
      .map((f) => ({ word: f === 'pereId' ? 'père' : 'mère', person: byId.get(source[f]) }))
    : []

  async function confirm() {
    setSaving(true)
    await onConfirm(source, changes)
    setSaving(false)
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Relier ces personnes"
      footer={
        <>
          <button className="btn btn-outline" type="button" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" type="button" disabled={!kind || saving} onClick={confirm}>
            {saving ? 'Enregistrement…' : 'Confirmer'}
          </button>
        </>
      }
    >
      <div className="link-pair">
        <div><Avatar person={source} /><strong>{fullName(source)}</strong></div>
        <span aria-hidden="true">→</span>
        <div><Avatar person={target} /><strong>{fullName(target)}</strong></div>
      </div>

      <div className="link-choices" role="radiogroup" aria-label="Type de lien">
        {[
          { id: 'spouse', title: `Conjoint(e) de ${fullName(target)}`, blocked: info.noSpouse },
          { id: 'child', title: `Enfant de ${fullName(target)}`, blocked: info.noChild }
        ].map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={kind === o.id}
            className="link-choice"
            disabled={Boolean(o.blocked)}
            onClick={() => setKind(o.id)}
          >
            <span>{o.title}</span>
            {o.blocked && <small>{o.blocked}</small>}
          </button>
        ))}
      </div>

      {kind === 'child' && info.spouses.length > 0 && (
        <div className="field">
          <span className="label">Autre parent</span>
          <Segmented
            label="Autre parent"
            value={coParent}
            onChange={setCoParent}
            options={[...info.spouses.map((p) => ({ value: p.id, label: fullName(p) })), { value: '', label: 'Aucun' }]}
          />
        </div>
      )}

      {kind && (
        <p className="link-summary" aria-live="polite">
          {kind === 'spouse'
            ? <><strong>{fullName(source)}</strong> sera le ou la conjoint(e) de <strong>{fullName(target)}</strong>.</>
            : <><strong>{fullName(source)}</strong> sera l'enfant de <strong>{fullName(target)}</strong>{other && <> et de <strong>{fullName(other)}</strong></>}. {fullName(target)} devient son {parentWord(target)}.</>}
        </p>
      )}

      {replaced.map((r) => (
        <p key={r.word} className="link-warning">Son lien avec {r.word === 'mère' ? 'sa mère actuelle' : 'son père actuel'}, {fullName(r.person)}, sera remplacé.</p>
      ))}
      {kind === 'spouse' && info.siblings && <p className="link-warning">Attention : ils ont un parent en commun.</p>}
    </Sheet>
  )
}
