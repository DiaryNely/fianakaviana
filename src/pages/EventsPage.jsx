import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import Avatar from '../components/Avatar'
import Icon from '../components/Icon'
import DateField from '../components/DateField'
import { useFamilyContext } from './FamilyLayout'
import { eventsForDate, upcomingEvents } from '../lib/genealogy'
import { fullName, formatDate, todayISO } from '../lib/format'

const weekdayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' })
const dayMonthFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })
const cap = (t) => t.replace(/^./, (c) => c.toUpperCase())
const shortDay = new Intl.DateTimeFormat('fr-FR', { day: 'numeric' })
const shortMonth = new Intl.DateTimeFormat('fr-FR', { month: 'short' })

const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`

const birthLine = (e) => (e.vivant ? `Fête ses ${e.years} ans` : `Aurait eu ${e.years} ans`)

/** Anniversaires : aujourd'hui en vedette, puis les 60 prochains jours, puis une date au choix. */
export default function EventsPage() {
  const { family } = useFamilyContext()
  const navigate = useNavigate()
  const persons = family.persons
  const [date, setDate] = useState('')

  const today = useMemo(() => eventsForDate(persons, todayISO()), [persons])
  const upcoming = useMemo(() => {
    const births = upcomingEvents(persons, 'dateNaissance', new Date(), 60).map((e) => ({ ...e, kind: 'birth' }))
    const deaths = upcomingEvents(persons, 'dateDeces', new Date(), 60).map((e) => ({ ...e, kind: 'death' }))
    return [...births, ...deaths].filter((e) => e.inDays > 0).sort((a, b) => a.inDays - b.inDays)
  }, [persons])
  const picked = useMemo(() => (date ? eventsForDate(persons, date) : null), [persons, date])

  const open = (p) => navigate(`/f/${family.code}?p=${p.id}`)
  const todayCount = today.births.length + today.deaths.length

  return (
    <motion.main className="screen with-tabbar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
      <h1 className="screen-title">Anniversaires</h1>

      <section className="today-hero" aria-labelledby="today-title">
        <h2 id="today-title">
          <span className="hero-day">{cap(weekdayFmt.format(new Date()))}</span>
          <span className="hero-date">{dayMonthFmt.format(new Date())}</span>
        </h2>
        <p>{todayCount ? `${plural(todayCount, 'anniversaire')} aujourd'hui dans la famille.` : 'Aucun anniversaire aujourd\'hui.'}</p>
        {todayCount > 0 && (
          <div className="list">
            {today.births.map((e) => (
              <button key={`b${e.person.id}`} type="button" className="row" onClick={() => open(e.person)}>
                <Avatar person={e.person} size="sm" />
                <span className="row-main">
                  <span className="row-title">{fullName(e.person)}</span>
                  <span className="row-sub" style={{ display: 'block' }}>{birthLine(e)}</span>
                </span>
                <Icon name="chevron-right" size={18} />
              </button>
            ))}
            {today.deaths.map((e) => (
              <button key={`d${e.person.id}`} type="button" className="row" onClick={() => open(e.person)}>
                <Avatar person={e.person} size="sm" />
                <span className="row-main">
                  <span className="row-title">{fullName(e.person)}</span>
                  <span className="row-sub" style={{ display: 'block' }}>Disparu{e.person.genre === 'F' ? 'e' : ''} il y a {plural(e.years, 'an')}</span>
                </span>
                <Icon name="chevron-right" size={18} />
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Une autre date</h2>
        </div>
        <div className="field">
          <label className="label visually-hidden" htmlFor="ev-date">Date</label>
          <DateField id="ev-date" allowFuture value={date} onChange={setDate} />
        </div>
        {picked && (
          picked.births.length + picked.deaths.length ? (
            <div className="list">
              {[...picked.births.map((e) => ({ ...e, kind: 'birth' })), ...picked.deaths.map((e) => ({ ...e, kind: 'death' }))].map((e) => (
                <button key={`${e.kind}${e.person.id}`} type="button" className="row" onClick={() => open(e.person)}>
                  <Avatar person={e.person} size="sm" />
                  <span className="row-main">
                    <span className="row-title">{fullName(e.person)}</span>
                    <span className="row-sub" style={{ display: 'block' }}>
                      {e.kind === 'birth' ? `Né${e.person.genre === 'F' ? 'e' : ''} le ${formatDate(e.date)}` : `Décédé${e.person.genre === 'F' ? 'e' : ''} le ${formatDate(e.date)}`}
                    </span>
                  </span>
                  <span className={`kind ${e.kind === 'death' ? 'memory' : ''}`}>{e.kind === 'birth' ? `${e.years} ans` : plural(e.years, 'an')}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="empty" style={{ padding: '16px 0' }}>Aucun anniversaire le {formatDate(date)}.</p>
          )
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">À venir</h2>
          <span className="section-note">60 prochains jours</span>
        </div>
        {upcoming.length ? (
          <div className="list">
            {upcoming.map((e) => (
              <button key={`${e.kind}${e.person.id}`} type="button" className="row" onClick={() => open(e.person)}>
                <span className="when">
                  <strong>{shortDay.format(e.when)}</strong>
                  <span>{shortMonth.format(e.when).replace('.', '')}</span>
                </span>
                <span className="row-main">
                  <span className="row-title">{fullName(e.person)}</span>
                  <span className="row-sub" style={{ display: 'block' }}>
                    {e.kind === 'birth' ? `${e.years} ans` : `${plural(e.years, 'an')} de souvenir`}
                    {', '}
                    {e.inDays === 1 ? 'demain' : `dans ${e.inDays} jours`}
                  </span>
                </span>
                <span className={`kind ${e.kind === 'death' ? 'memory' : ''}`}>{e.kind === 'birth' ? 'Naissance' : 'Souvenir'}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="empty">Aucun anniversaire dans les 60 prochains jours.</p>
        )}
      </section>
    </motion.main>
  )
}
