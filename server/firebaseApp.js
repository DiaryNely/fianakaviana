import { initializeApp, getApps, cert, applicationDefault } from 'firebase-admin/app'

/**
 * Application Firebase Admin partagée (Firestore et Authentication).
 * Identifiants : FIREBASE_SERVICE_ACCOUNT (JSON, ou JSON encodé en base64),
 * sinon GOOGLE_APPLICATION_CREDENTIALS.
 */
function credentials() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!raw) return applicationDefault()
  const json = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')
  return cert(JSON.parse(json))
}

export const hasFirebaseCredentials = () =>
  Boolean(process.env.FIREBASE_SERVICE_ACCOUNT || process.env.GOOGLE_APPLICATION_CREDENTIALS)

export function getAdminApp() {
  if (!getApps().length) {
    initializeApp({ credential: credentials(), projectId: process.env.FIREBASE_PROJECT_ID || undefined })
  }
  return getApps()[0]
}
