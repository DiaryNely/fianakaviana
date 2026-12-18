/*
 * Logique généalogique pure : reconstruction de l'arbre à partir des
 * personnes JSON (pereId / mereId / conjointIds), calcul de layout,
 * filtres, statistiques, événements et recherche.
 */

export const CARD_W = 210
export const CARD_H = 88
const COUPLE_GAP = 28
const SIBLING_GAP = 42
const TREE_GAP = 96
const LEVEL_H = CARD_H + 118
const PAD = 48

export function indexById(persons) {
  return new Map(persons.map((p) => [p.id, p]))
}

/**
 * Adresse d'une personne. Un enfant reprend en priorité celle de ses parents (père puis mère,
 * en remontant si besoin) ; s'il a saisi sa propre adresse, c'est elle qui est utilisée.
 */
export function addressOf(byId, person, depth = 0) {
  if (!person) return { adresse: '', heritee: false }
  if (person.adresse && person.adresse.trim()) return { adresse: person.adresse.trim(), heritee: false }
  if (depth < 5) {
    for (const id of [person.pereId, person.mereId]) {
      const found = addressOf(byId, byId.get(id), depth + 1).adresse
      if (found) return { adresse: found, heritee: true }
    }
  }
  return { adresse: '', heritee: false }
}

export function childrenOf(persons, pid) {
  return persons.filter((c) => c.pereId === pid || c.mereId === pid)
}

export function parentsOf(byId, person) {
  return [person.pereId, person.mereId].map((id) => (id ? byId.get(id) : null)).filter(Boolean)
}

const compareBirth = (a, b) => String(a.dateNaissance || '9999').localeCompare(String(b.dateNaissance || '9999'))

export function descendantsSet(persons, pid) {
  const out = new Set()
  const stack = [pid]
  while (stack.length) {
    const id = stack.pop()
    for (const c of persons) {
      if ((c.pereId === id || c.mereId === id) && !out.has(c.id)) {
        out.add(c.id)
        stack.push(c.id)
      }
    }
  }
  return out
}

export function ancestorsSet(persons, pid) {
  const byId = indexById(persons)
  const out = new Set()
  const stack = [pid]
  while (stack.length) {
    const p = byId.get(stack.pop())
    if (!p) continue
    for (const parentId of [p.pereId, p.mereId]) {
      if (parentId && byId.has(parentId) && !out.has(parentId)) {
        out.add(parentId)
        stack.push(parentId)
      }
    }
  }
  return out
}

function addSpouses(persons, set) {
  const byId = indexById(persons)
  for (const id of [...set]) {
    const p = byId.get(id)
    if (p) for (const sid of p.conjointIds || []) if (byId.has(sid)) set.add(sid)
  }
  return set
}

export function visibleSetFor(persons, mode, focusId) {
  if (mode === 'full' || !focusId) return new Set(persons.map((p) => p.id))
  if (mode === 'descendants') {
    const set = descendantsSet(persons, focusId)
    set.add(focusId)
    return addSpouses(persons, set)
  }
  if (mode === 'ancestors') {
    const set = ancestorsSet(persons, focusId)
    set.add(focusId)
    return set
  }
  // branche : ancêtres + descendants (+ conjoints des descendants)
  const desc = descendantsSet(persons, focusId)
  desc.add(focusId)
  addSpouses(persons, desc)
  for (const id of ancestorsSet(persons, focusId)) desc.add(id)
  return desc
}

/* ------------------------------------------------------------------ */
/* Forêt d'unités (personne + conjoints, enfants dessous)              */
/* ------------------------------------------------------------------ */

function buildUnitForest(persons, visible, rootId = null) {
  const byId = indexById(persons)
  const placed = new Set()
  const isVis = (id) => Boolean(id && visible.has(id) && byId.has(id))

  const coParents = (pid) => {
    const out = []
    for (const c of persons) {
      if (c.pereId === pid && c.mereId) out.push(c.mereId)
      if (c.mereId === pid && c.pereId) out.push(c.pereId)
    }
    return out
  }

  function buildUnit(pid, gen) {
    placed.add(pid)
    const p = byId.get(pid)
    const partners = []
    for (const sid of [...(p.conjointIds || []), ...coParents(pid)]) {
      if (isVis(sid) && !placed.has(sid) && !partners.includes(sid)) {
        partners.push(sid)
        placed.add(sid)
      }
    }
    const members = [pid, ...partners]
    const kids = persons
      .filter((c) => isVis(c.id) && !placed.has(c.id) && members.some((m) => c.pereId === m || c.mereId === m))
      .sort(compareBirth)
    for (const k of kids) placed.add(k.id)
    return { members, gen, children: kids.map((k) => buildUnit(k.id, gen + 1)) }
  }

  if (rootId) return [buildUnit(rootId, 0)]

  const forest = []
  const roots = persons
    .filter((p) => isVis(p.id) && !isVis(p.pereId) && !isVis(p.mereId))
    .sort(compareBirth)
  for (const r of roots) if (!placed.has(r.id)) forest.push(buildUnit(r.id, 0))
  for (const p of persons) if (isVis(p.id) && !placed.has(p.id)) forest.push(buildUnit(p.id, 0))
  return forest
}

function measureUnit(unit) {
  unit.membersW = unit.members.length * CARD_W + (unit.members.length - 1) * COUPLE_GAP
  unit.childrenW = unit.children.reduce((s, c) => s + measureUnit(c), 0) + Math.max(0, unit.children.length - 1) * SIBLING_GAP
  unit.w = Math.max(unit.membersW, unit.childrenW)
  return unit.w
}

function areCoupled(byId, aId, bId) {
  const a = byId.get(aId)
  const b = byId.get(bId)
  if (!a || !b) return false
  if ((a.conjointIds || []).includes(bId)) return true
  return byId.size > 0 && [...byId.values()].some(
    (c) => (c.pereId === aId && c.mereId === bId) || (c.pereId === bId && c.mereId === aId)
  )
}

function assignUnit(unit, x0, byId, nodes, edges, pos) {
  const cx = x0 + unit.w / 2
  const rowY = unit.gen * LEVEL_H
  const startX = cx - unit.membersW / 2
  unit.members.forEach((id, i) => {
    const node = { id, x: startX + i * (CARD_W + COUPLE_GAP), y: rowY }
    nodes.push(node)
    pos.set(id, node)
  })

  // liens de couple entre membres de l'unité
  for (let i = 0; i < unit.members.length; i++) {
    for (let j = i + 1; j < unit.members.length; j++) {
      if (!areCoupled(byId, unit.members[i], unit.members[j])) continue
      const a = pos.get(unit.members[i])
      const b = pos.get(unit.members[j])
      if (j === i + 1) {
        edges.push({ kind: 'couple', pts: [[a.x + CARD_W, a.y + CARD_H / 2], [b.x, b.y + CARD_H / 2]] })
      } else {
        const below = rowY + CARD_H + 14
        edges.push({
          kind: 'couple',
          pts: [[a.x + CARD_W / 2, a.y + CARD_H], [a.x + CARD_W / 2, below], [b.x + CARD_W / 2, below], [b.x + CARD_W / 2, b.y + CARD_H]]
        })
      }
    }
  }

  let cur = x0 + (unit.w - unit.childrenW) / 2
  for (const ch of unit.children) {
    assignUnit(ch, cur, byId, nodes, edges, pos)
    cur += ch.w + SIBLING_GAP

    // lien parents → enfant
    const child = byId.get(ch.members[0])
    const childNode = pos.get(child.id)
    const fNode = child.pereId ? pos.get(child.pereId) : null
    const mNode = child.mereId ? pos.get(child.mereId) : null
    const inUnit = (n) => n && unit.members.includes(n.id)
    const father = inUnit(fNode) ? fNode : null
    const mother = inUnit(mNode) ? mNode : null
    let ax, ay
    if (father && mother) {
      const iF = unit.members.indexOf(father.id)
      const iM = unit.members.indexOf(mother.id)
      if (Math.abs(iF - iM) === 1) {
        const left = iF < iM ? father : mother
        const right = iF < iM ? mother : father
        ax = (left.x + CARD_W + right.x) / 2
        ay = rowY + CARD_H / 2
      } else {
        ax = (father.x + mother.x) / 2 + CARD_W / 2
        ay = rowY + CARD_H + 14
      }
    } else {
      const solo = father || mother || pos.get(unit.members[0])
      ax = solo.x + CARD_W / 2
      ay = solo.y + CARD_H
    }
    const busY = childNode.y - 46
    edges.push({
      kind: 'pc',
      pts: [[ax, ay], [ax, busY], [childNode.x + CARD_W / 2, busY], [childNode.x + CARD_W / 2, childNode.y]]
    })
  }
}

function layoutForestRaw(persons, visible, rootId = null) {
  const byId = indexById(persons)
  const forest = buildUnitForest(persons, visible, rootId)
  const nodes = []
  const edges = []
  const pos = new Map()
  let cursor = 0
  for (const unit of forest) {
    measureUnit(unit)
    assignUnit(unit, cursor, byId, nodes, edges, pos)
    cursor += unit.w + TREE_GAP
  }
  return { nodes, edges }
}

/* ------------------------------------------------------------------ */
/* Pedigree (ascendance) : la personne en bas, les ancêtres au-dessus  */
/* ------------------------------------------------------------------ */

function layoutPedigreeRaw(persons, focusId) {
  const byId = indexById(persons)
  const nodes = []
  const edges = []

  function build(pid, seen) {
    const p = byId.get(pid)
    const next = new Set(seen)
    next.add(pid)
    const f = p && p.pereId && byId.has(p.pereId) && !seen.has(p.pereId) ? build(p.pereId, next) : null
    const m = p && p.mereId && byId.has(p.mereId) && !seen.has(p.mereId) ? build(p.mereId, next) : null
    const parentsW = (f ? f.w : 0) + (m ? m.w : 0) + (f && m ? SIBLING_GAP : 0)
    const w = Math.max(CARD_W, parentsW)
    return {
      w,
      place(x0, gen) {
        const rowY = gen * LEVEL_H
        const fPos = f ? f.place(x0 + (w - parentsW) / 2, gen - 1) : null
        const mPos = m ? m.place(x0 + (w - parentsW) / 2 + (f ? f.w + SIBLING_GAP : 0), gen - 1) : null
        let x
        if (fPos && mPos) x = (fPos.x + mPos.x) / 2
        else if (fPos || mPos) x = (fPos || mPos).x
        else x = x0 + w / 2 - CARD_W / 2
        const node = { id: pid, x, y: rowY }
        nodes.push(node)
        if (fPos && mPos) {
          edges.push({ kind: 'couple', pts: [[fPos.x + CARD_W, fPos.y + CARD_H / 2], [mPos.x, mPos.y + CARD_H / 2]] })
          const ax = (fPos.x + mPos.x) / 2 + CARD_W / 2
          edges.push({ kind: 'pc', pts: [[ax, fPos.y + CARD_H / 2], [ax, rowY - 46], [x + CARD_W / 2, rowY - 46], [x + CARD_W / 2, rowY]] })
        } else if (fPos || mPos) {
          const solo = fPos || mPos
          const ax = solo.x + CARD_W / 2
          edges.push({ kind: 'pc', pts: [[ax, solo.y + CARD_H], [ax, rowY - 46], [x + CARD_W / 2, rowY - 46], [x + CARD_W / 2, rowY]] })
        }
        return node
      }
    }
  }

  build(focusId, new Set()).place(0, 0)
  return { nodes, edges }
}

/* ------------------------------------------------------------------ */
/* Layout public                                                       */
/* ------------------------------------------------------------------ */

function normalize(layouts) {
  const nodes = layouts.flatMap((l) => l.nodes)
  const edges = layouts.flatMap((l) => l.edges)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const n of nodes) {
    minX = Math.min(minX, n.x); minY = Math.min(minY, n.y)
    maxX = Math.max(maxX, n.x + CARD_W); maxY = Math.max(maxY, n.y + CARD_H)
  }
  for (const e of edges) for (const [x, y] of e.pts) {
    minX = Math.min(minX, x); minY = Math.min(minY, y)
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y)
  }
  if (!nodes.length) return { nodes: [], edges: [], width: 0, height: 0 }
  const dx = PAD - minX
  const dy = PAD - minY
  for (const n of nodes) { n.x += dx; n.y += dy }
  for (const e of edges) e.pts = e.pts.map(([x, y]) => [x + dx, y + dy])
  return { nodes, edges, width: maxX - minX + PAD * 2, height: maxY - minY + PAD * 2 }
}

export function computeLayout(persons, { mode = 'full', focusId = null } = {}) {
  if (!persons.length) return { nodes: [], edges: [], width: 0, height: 0 }
  if (mode !== 'full' && focusId && !persons.some((p) => p.id === focusId)) mode = 'full'

  if (mode === 'ancestors' && focusId) {
    return normalize([layoutPedigreeRaw(persons, focusId)])
  }

  if (mode === 'descendants' && focusId) {
    const visible = visibleSetFor(persons, 'descendants', focusId)
    return normalize([layoutForestRaw(persons, visible, focusId)])
  }

  if (mode === 'branch' && focusId) {
    const visible = visibleSetFor(persons, 'descendants', focusId)
    const desc = layoutForestRaw(persons, visible, focusId)
    const ped = layoutPedigreeRaw(persons, focusId)
    const descFocus = desc.nodes.find((n) => n.id === focusId)
    const pedFocus = ped.nodes.find((n) => n.id === focusId)
    const dx = descFocus.x - pedFocus.x
    const pedNodes = ped.nodes.filter((n) => n.id !== focusId).map((n) => ({ ...n, x: n.x + dx }))
    const pedEdges = ped.edges.map((e) => ({ ...e, pts: e.pts.map(([x, y]) => [x + dx, y]) }))
    return normalize([desc, { nodes: pedNodes, edges: pedEdges }])
  }

  return normalize([layoutForestRaw(persons, visibleSetFor(persons, 'full'))])
}

/* ------------------------------------------------------------------ */
/* Statistiques                                                        */
/* ------------------------------------------------------------------ */

export function countGenerations(persons) {
  if (!persons.length) return 0
  const forest = buildUnitForest(persons, new Set(persons.map((p) => p.id)))
  let max = 0
  const walk = (unit) => {
    max = Math.max(max, unit.gen + 1)
    unit.children.forEach(walk)
  }
  forest.forEach(walk)
  return max
}

export function countRelations(persons) {
  let parentLinks = 0
  const couplePairs = new Set()
  for (const p of persons) {
    if (p.pereId) parentLinks++
    if (p.mereId) parentLinks++
    for (const sid of p.conjointIds || []) {
      couplePairs.add([p.id, sid].sort().join('|'))
    }
  }
  return { parentLinks, couples: couplePairs.size, total: parentLinks + couplePairs.size }
}

export function ageOf(person, at = new Date()) {
  if (!person.dateNaissance) return null
  if (person.decede && !person.dateDeces) return null
  const end = person.dateDeces ? new Date(person.dateDeces) : at
  const birth = new Date(person.dateNaissance)
  let age = end.getFullYear() - birth.getFullYear()
  const m = end.getMonth() - birth.getMonth()
  if (m < 0 || (m === 0 && end.getDate() < birth.getDate())) age--
  return age
}

export function familyStats(persons, refDate = new Date()) {
  const vivants = persons.filter((p) => !p.decede && !p.dateDeces)
  const ages = vivants.map((p) => ageOf(p, refDate)).filter((a) => a !== null)
  const doyen = vivants
    .filter((p) => p.dateNaissance)
    .sort((a, b) => a.dateNaissance.localeCompare(b.dateNaissance))[0] || null
  return {
    total: persons.length,
    vivants: vivants.length,
    decedes: persons.length - vivants.length,
    hommes: persons.filter((p) => p.genre === 'M').length,
    femmes: persons.filter((p) => p.genre === 'F').length,
    generations: countGenerations(persons),
    relations: countRelations(persons),
    ageMoyen: ages.length ? Math.round(ages.reduce((s, a) => s + a, 0) / ages.length) : null,
    doyen
  }
}

/* ------------------------------------------------------------------ */
/* Événements familiaux                                                */
/* ------------------------------------------------------------------ */

const monthDay = (iso) => iso && iso.slice(5)

export function eventsForDate(persons, dateStr) {
  const md = monthDay(dateStr)
  const year = Number(dateStr.slice(0, 4))
  const births = []
  const deaths = []
  for (const p of persons) {
    if (p.dateNaissance && monthDay(p.dateNaissance) === md && Number(p.dateNaissance.slice(0, 4)) <= year) {
      births.push({ person: p, date: p.dateNaissance, years: year - Number(p.dateNaissance.slice(0, 4)), vivant: !p.decede && !p.dateDeces })
    }
    if (p.dateDeces && monthDay(p.dateDeces) === md && Number(p.dateDeces.slice(0, 4)) <= year) {
      deaths.push({ person: p, date: p.dateDeces, years: year - Number(p.dateDeces.slice(0, 4)) })
    }
  }
  const byYears = (a, b) => b.years - a.years
  return { births: births.sort(byYears), deaths: deaths.sort(byYears) }
}

export function upcomingEvents(persons, field, from = new Date(), days = 30) {
  const out = []
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  for (const p of persons) {
    const iso = p[field]
    if (!iso) continue
    if (field === 'dateNaissance' && (p.decede || p.dateDeces)) continue
    const [, m, d] = iso.split('-').map(Number)
    let next = new Date(start.getFullYear(), m - 1, d)
    if (next < start) next = new Date(start.getFullYear() + 1, m - 1, d)
    const inDays = Math.round((next - start) / 86400000)
    if (inDays <= days) {
      out.push({ person: p, when: next, inDays, years: next.getFullYear() - Number(iso.slice(0, 4)) })
    }
  }
  return out.sort((a, b) => a.inDays - b.inDays)
}

/* ------------------------------------------------------------------ */
/* Recherche                                                           */
/* ------------------------------------------------------------------ */

export const foldText = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const fold = foldText

export function searchPersons(persons, query, limit = 12) {
  const q = fold(query).trim()
  if (!q) return []
  return persons
    .filter((p) => fold(`${p.prenom} ${p.nom}`).includes(q) || fold(`${p.nom} ${p.prenom}`).includes(q))
    .sort(compareBirth)
    .slice(0, limit)
}
