import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { todayISO } from '../lib/format'

const pad = (n) => String(n).padStart(2, '0')

export function isoToText(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

// « 12031958 » devient « 12/03/1958 », au fil de la frappe
function format(digits) {
  const d = digits.slice(0, 8)
  if (d.length <= 2) return d
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`
}

function analyse(text, allowFuture) {
  const d = text.replace(/\D/g, '')
  if (!d) return { status: 'empty', iso: '' }
  if (d.length < 8) return { status: 'partial', iso: '' }
  const day = +d.slice(0, 2)
  const month = +d.slice(2, 4)
  const year = +d.slice(4, 8)
  const date = new Date(year, month - 1, day)
  if (year < 1000 || month < 1 || month > 12 || date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return { status: 'invalid', iso: '' }
  }
  const iso = `${year}-${pad(month)}-${pad(day)}`
  if (!allowFuture && iso > todayISO()) return { status: 'future', iso: '' }
  return { status: 'ok', iso }
}

const MESSAGES = {
  partial: 'Date incomplète : saisissez le jour, le mois et l\'année (JJ/MM/AAAA).',
  invalid: 'Cette date n\'existe pas.',
  future: 'Cette date est dans le futur.'
}

/**
 * Date saisie au clavier (JJ/MM/AAAA) avec calendrier facultatif.
 * Plus pratique qu'un sélecteur natif, surtout sur téléphone pour une année ancienne.
 * `value` et `onChange` utilisent le format ISO (AAAA-MM-JJ) ou une chaîne vide.
 * Une saisie incomplète ou impossible bloque l'envoi du formulaire (validation native).
 */
export default function DateField({ id, value, onChange, allowFuture = false, required = false }) {
  const [text, setText] = useState(() => isoToText(value))
  const [touched, setTouched] = useState(false)
  const input = useRef(null)
  const picker = useRef(null)

  const { status } = analyse(text, allowFuture)
  const message = MESSAGES[status] || ''

  // la valeur change depuis l'extérieur (formulaire prérempli, remise à zéro)
  useEffect(() => {
    if ((value || '') !== analyse(text, allowFuture).iso) setText(isoToText(value))
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { input.current?.setCustomValidity(message) }, [message])

  function onInput(e) {
    const raw = e.target.value.trim()
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw) // date collée au format ISO
    const digits = iso ? `${iso[3]}${iso[2]}${iso[1]}` : raw.replace(/\D/g, '')
    const next = format(digits)
    setText(next)
    onChange(analyse(next, allowFuture).iso)
  }

  function openPicker() {
    const el = picker.current
    if (!el) return
    try { el.showPicker?.() } catch { /* le toucher natif s'en charge */ }
  }

  return (
    <>
      <div className="input-wrap">
        <input
          ref={input}
          id={id}
          className="input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="next"
          placeholder="JJ/MM/AAAA"
          maxLength={10}
          value={text}
          required={required}
          aria-invalid={touched && Boolean(message)}
          onChange={onInput}
          onBlur={() => setTouched(true)}
        />
        <span className="input-toggle date-icon" aria-hidden="true">
          <Icon name="calendar" size={21} />
        </span>
        {/* vrai champ date posé, invisible, sur l'icône : le toucher l'atteint directement (obligatoire sur mobile) */}
        <input
          ref={picker}
          type="date"
          className="date-native"
          aria-label="Choisir dans le calendrier"
          value={value || ''}
          max={allowFuture ? undefined : todayISO()}
          onClick={openPicker}
          onChange={(e) => { setText(isoToText(e.target.value)); onChange(e.target.value) }}
        />
      </div>
      {touched && message && <span className="hint hint-error" role="alert">{message}</span>}
    </>
  )
}
