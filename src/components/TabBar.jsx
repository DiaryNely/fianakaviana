import { NavLink } from 'react-router-dom'
import { motion } from 'motion/react'
import Icon from './Icon'

/** Onglets du bas (téléphone) ; sur bureau les mêmes liens passent dans la barre du haut. */
export default function TabBar({ items }) {
  return (
    <nav className="tabbar" aria-label="Sections de la famille">
      <div className="tabbar-inner">
        {items.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`} title={it.label} aria-label={it.label}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="tab-dot" className="tab-dot" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />}
                <Icon name={it.icon} size={22} strokeWidth={isActive ? 2.2 : 1.8} />
                <span className="visually-hidden">{it.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
