// Crée (ou met à jour) un compte administrateur Firebase et lui donne le droit « admin ».
//   npm run create-admin -- email@exemple.com "mot de passe d'au moins 8 caractères"
// Nécessite FIREBASE_SERVICE_ACCOUNT (ou GOOGLE_APPLICATION_CREDENTIALS) dans .env / l'environnement.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getAuth } from 'firebase-admin/auth'
import { getAdminApp, hasFirebaseCredentials } from '../server/firebaseApp.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
for (const f of ['.env.local', '.env']) { try { process.loadEnvFile(path.join(root, f)) } catch { /* absent */ } }

const [email, password] = process.argv.slice(2)
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
  console.error(email
    ? `L'adresse « ${email} » n'est pas valide (il manque peut-être le point : nom@gmail.com).`
    : 'Usage : npm run create-admin -- email@exemple.com "mot de passe"')
  process.exit(1)
}
if (!hasFirebaseCredentials()) {
  console.error('Identifiants Firebase introuvables : définissez FIREBASE_SERVICE_ACCOUNT dans .env')
  process.exit(1)
}

try {
  const auth = getAuth(getAdminApp())
  let user
  try {
    user = await auth.getUserByEmail(email)
    if (password) {
      if (password.length < 8) { console.error('Le mot de passe doit faire 8 caractères minimum.'); process.exit(1) }
      await auth.updateUser(user.uid, { password })
    }
    console.log(`Compte existant : ${email}`)
  } catch (e) {
    if (e.code !== 'auth/user-not-found') throw e
    if (!password || password.length < 8) { console.error('Nouveau compte : indiquez un mot de passe de 8 caractères minimum.'); process.exit(1) }
    user = await auth.createUser({ email, password, emailVerified: true })
    console.log(`Compte créé : ${email}`)
  }
  await auth.setCustomUserClaims(user.uid, { admin: true })
  console.log('Droit administrateur accordé. Reconnectez-vous pour qu\'il soit pris en compte.')
} catch (e) {
  // message court : la trace complète d'une erreur Firebase contient un jeton d'accès
  console.error(`Échec (${e.code || 'erreur'}) : ${e.message}`)
  process.exit(1)
}
