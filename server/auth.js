import { getAuth } from 'firebase-admin/auth'
import { getAdminApp, hasFirebaseCredentials } from './firebaseApp.js'
import { httpError } from './errors.js'

/**
 * Authentification admin : Firebase Authentication.
 * Le navigateur se connecte avec Firebase (email + mot de passe) et envoie son jeton d'identité ;
 * le serveur le vérifie et exige la revendication personnalisée `admin: true`
 * (posée par `npm run create-admin`).
 */
export async function requireAdmin(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) throw httpError(401, 'Authentification administrateur requise')
  if (!hasFirebaseCredentials()) throw httpError(503, 'Firebase n\'est pas configuré sur le serveur')
  let decoded
  try {
    decoded = await getAuth(getAdminApp()).verifyIdToken(token)
  } catch {
    throw httpError(401, 'Session expirée ou invalide')
  }
  if (decoded.admin !== true) throw httpError(403, 'Ce compte n\'a pas accès à l\'administration')
  return decoded
}
