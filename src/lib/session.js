import { createStore, useStore } from './store'
import { hasStoredSession, loadAuth } from './firebase'

/** État de l'admin : `ready` passe à true une fois la session Firebase vérifiée. */
export const session = createStore({ ready: !hasStoredSession(), isAdmin: false, expired: false, email: '' })

const MESSAGES = {
  'auth/invalid-credential': 'Email ou mot de passe incorrect.',
  'auth/invalid-email': 'Cette adresse email n\'est pas valide.',
  'auth/user-disabled': 'Ce compte a été désactivé.',
  'auth/too-many-requests': 'Trop de tentatives. Patientez quelques minutes avant de réessayer.',
  'auth/network-request-failed': 'Connexion impossible. Vérifiez votre réseau.',
  'auth/configuration-not-found': 'La connexion n\'est pas encore activée sur ce projet Firebase.',
  'auth/operation-not-allowed': 'La connexion par email n\'est pas activée sur ce projet Firebase.'
}
const explain = (e) => new Error(MESSAGES[e?.code] || e?.message || 'Connexion impossible.')

let watching = false

/** Surveille la session Firebase (au démarrage si une session est mémorisée, ou à l'ouverture de /admin). */
export async function watchSession() {
  if (watching) return
  watching = true
  const { auth, onAuthStateChanged, signOut } = await loadAuth()
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      session.set({ ready: true, isAdmin: false, email: '' })
      return
    }
    try {
      const { claims } = await user.getIdTokenResult()
      if (claims.admin !== true) {
        await signOut(auth)
        session.set({ ready: true, isAdmin: false, email: '' })
        return
      }
      session.set({ ready: true, isAdmin: true, expired: false, email: user.email || '' })
    } catch {
      session.set({ ready: true, isAdmin: false, email: '' })
    }
  })
}

if (hasStoredSession()) watchSession()

export async function login(email, password) {
  await watchSession()
  const { auth, signInWithEmailAndPassword, signOut } = await loadAuth()
  let cred
  try {
    cred = await signInWithEmailAndPassword(auth, email.trim(), password)
  } catch (e) {
    throw explain(e)
  }
  const { claims } = await cred.user.getIdTokenResult(true)
  if (claims.admin !== true) {
    await signOut(auth)
    throw new Error('Ce compte n\'a pas accès à l\'administration.')
  }
  session.set({ ready: true, isAdmin: true, expired: false, email: cred.user.email || '' })
}

export async function logout() {
  const { auth, signOut } = await loadAuth()
  await signOut(auth)
  session.set({ ready: true, isAdmin: false, expired: false, email: '' })
}

export async function resetPassword(email) {
  const { auth, sendPasswordResetEmail } = await loadAuth()
  try {
    await sendPasswordResetEmail(auth, email.trim())
  } catch (e) {
    // pas d'indication sur l'existence du compte : seules les erreurs de saisie ou de réseau sont remontées
    if (e?.code === 'auth/invalid-email' || e?.code === 'auth/network-request-failed') throw explain(e)
  }
}

/** Appelé par l'API quand le serveur refuse le jeton : retour en lecture seule. */
export function expireSession() {
  session.set({ isAdmin: false, expired: true })
  loadAuth().then(({ auth, signOut }) => signOut(auth)).catch(() => {})
}

export const useSession = () => useStore(session)
