const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const dateShortFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

export function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : dateFmt.format(d)
}

export function formatDateShort(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : dateShortFmt.format(d)
}

export function todayISO() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Usage malgache : le nom d'abord (en grand), puis le prénom, facultatif. */
export const nameParts = (p) => ({ first: p.nom, last: p.prenom || '' })
export const shortName = (p) => fullName(p)

export function fullName(person) {
  return person ? `${person.nom} ${person.prenom || ''}`.trim() : ''
}

export function initials(person) {
  if (!person) return ''
  return `${(person.nom || '')[0] || ''}${(person.prenom || '')[0] || ''}`.toUpperCase()
}

/** Décédé(e) : indiqué explicitement, ou déduit d'une date de décès. La date reste facultative. */
export const isDeceased = (person) => Boolean(person && (person.decede || person.dateDeces))

export function lifespan(person) {
  const b = person.dateNaissance ? new Date(person.dateNaissance).getFullYear() : '?'
  if (!isDeceased(person)) return `${b}`
  return `${b}-${person.dateDeces ? new Date(person.dateDeces).getFullYear() : '?'}`
}

export function formatDateCompact(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}
