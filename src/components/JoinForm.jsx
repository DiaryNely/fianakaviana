import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { rememberFamily } from '../lib/myFamilies'

// accepte le code seul ou le lien complet collé tel quel
function extractCode(raw) {
  const fromLink = String(raw).match(/\/f\/([A-Za-z0-9]+)/)
  return (fromLink ? fromLink[1] : raw).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
}

/** Saisie du code de famille (6 caractères) ou collage du lien reçu. */
export default function JoinForm({ autoFocus = false, onJoined }) {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (code.length < 6) { setError('Le code compte 6 caractères.'); return }
    setBusy(true)
    setError('')
    try {
      const family = await api.shared(code)
      rememberFamily(family)
      onJoined?.()
      navigate(`/f/${family.code}`)
    } catch (err) {
      setError(err.status === 404 ? 'Aucune famille ne correspond à ce code. Vérifiez les 6 caractères.' : err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="code-form" onSubmit={submit} noValidate>
      <label className="label" htmlFor="family-code" style={{ display: 'block', marginBottom: 8 }}>Code de la famille</label>
      <input
        id="family-code"
        className="code-input"
        value={code}
        onChange={(e) => { setCode(extractCode(e.target.value)); setError('') }}
        placeholder="ABC123"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck="false"
        inputMode="text"
        autoFocus={autoFocus}
        aria-describedby={error ? 'code-error' : 'code-help'}
        aria-invalid={Boolean(error)}
      />
      {error
        ? <p id="code-error" className="hint" style={{ color: '#fff', background: 'var(--laterite)', padding: '8px 12px', borderRadius: 12, marginTop: 10 }} role="alert">{error}</p>
        : <p id="code-help" className="hint" style={{ marginTop: 8 }}>Vous pouvez aussi coller le lien reçu.</p>}
      <button className="btn btn-primary btn-block" type="submit" disabled={busy || code.length < 6}>
        {busy ? 'Ouverture…' : 'Ouvrir la famille'}
      </button>
    </form>
  )
}
