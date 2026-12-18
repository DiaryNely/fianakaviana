import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import Icon from '../components/Icon'
import { login, useSession } from '../lib/session'

export default function Login() {
  const { expired } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(email, password)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <div className="login-top">
        <Link to="/" className="brand"><img src="/favicon.svg" alt="" />Fianakaviana</Link>
        <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 24 }}>
          Administration
        </motion.h1>
        <p>Créer les familles, ajouter des personnes, partager les codes. Consulter un arbre ne demande aucun compte.</p>
      </div>
      <motion.form className="login-form" onSubmit={submit} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
        {expired && !error && <div className="alert" role="alert">Votre session a expiré. Reconnectez-vous.</div>}
        {error && <div className="alert" role="alert">{error}</div>}
        <div className="field">
          <label className="label" htmlFor="login-user">Adresse email</label>
          <input id="login-user" className="input" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck="false" required autoFocus />
        </div>
        <div className="field">
          <label className="label" htmlFor="login-pass">Mot de passe</label>
          <div className="input-wrap">
            <input
              id="login-pass"
              className="input"
              type={visible ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              autoCapitalize="none"
              spellCheck="false"
              required
            />
            <button
              type="button"
              className="input-toggle"
              aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              aria-pressed={visible}
              onClick={() => setVisible((v) => !v)}
            >
              <Icon name={visible ? 'eye-off' : 'eye'} size={22} />
            </button>
          </div>
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          <Icon name="log-in" size={19} />{busy ? 'Connexion…' : 'Se connecter'}
        </button>
        <div style={{ textAlign: 'center' }}>
          <Link to="/" className="footer-link" style={{ color: 'var(--muted)', marginTop: 12 }}><Icon name="chevron-left" size={16} />Retour à l'accueil</Link>
        </div>
      </motion.form>
    </main>
  )
}
