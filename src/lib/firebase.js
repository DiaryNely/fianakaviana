/**
 * Firebase Authentication côté navigateur, chargé à la demande :
 * les visiteurs (qui n'ont pas de compte) ne téléchargent jamais ce code.
 * La configuration web de Firebase est publique par conception ; la sécurité repose
 * sur la vérification du jeton et du droit « admin » par le serveur.
 */
const config = {
  apiKey: 'AIzaSyBwaRORlX0uY2JeA4CNydyUjNG3L8lmX-g',
  authDomain: 'fianakaviana-66607.firebaseapp.com',
  projectId: 'fianakaviana-66607',
  appId: '1:317013516761:web:3e9fe188de203e005c39c8'
}

let ready = null

export function loadAuth() {
  ready ||= (async () => {
    const [{ initializeApp }, mod] = await Promise.all([import('firebase/app'), import('firebase/auth')])
    const app = initializeApp(config)
    // localStorage (et non IndexedDB) : permet de savoir sans charger Firebase si un admin est connecté
    const auth = mod.initializeAuth(app, { persistence: mod.browserLocalPersistence })
    auth.languageCode = 'fr'
    return { auth, ...mod }
  })()
  return ready
}

/** Une session administrateur est-elle mémorisée sur cet appareil ? (sans charger Firebase) */
export function hasStoredSession() {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith('firebase:authUser:'))
  } catch {
    return false
  }
}
