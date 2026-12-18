import { initials } from '../lib/format'

export default function Avatar({ person, size = '', className = '' }) {
  if (!person) return null
  return (
    <span className={`avatar ${size} g-${person.genre} ${person.decede || person.dateDeces ? 'gone' : ''} ${className}`}>
      {person.photo ? <img src={person.photo} alt="" /> : initials(person)}
    </span>
  )
}
