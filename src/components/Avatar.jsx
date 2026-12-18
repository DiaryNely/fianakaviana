import { initials } from '../lib/format'
import { openPhoto } from './PhotoViewer'

export default function Avatar({ person, size = '', className = '', zoomable = false }) {
  if (!person) return null
  const zoom = zoomable && person.photo
  return (
    <span
      className={`avatar ${size} g-${person.genre} ${person.decede || person.dateDeces ? 'gone' : ''} ${zoom ? 'zoomable' : ''} ${className}`}
      {...(zoom ? { role: 'button', tabIndex: 0, 'aria-label': 'Agrandir la photo', onClick: () => openPhoto(person), onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPhoto(person) } } } : {})}
    >
      {person.photo ? <img src={person.photo} alt="" /> : initials(person)}
    </span>
  )
}
