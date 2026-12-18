import { hasStoredSession, loadAuth } from './firebase'
import { expireSession } from './session'

/** Jeton d'identité Firebase de l'admin connecté (renouvelé automatiquement), ou rien pour un visiteur. */
async function authHeader() {
  if (!hasStoredSession()) return {}
  try {
    const { auth } = await loadAuth()
    await auth.authStateReady?.()
    const token = await auth.currentUser?.getIdToken()
    return token ? { Authorization: `Bearer ${token}` } : {}
  } catch {
    return {}
  }
}

async function request(method, url, body) {
  const headers = { ...(await authHeader()) }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let res
  try {
    res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  } catch {
    throw new Error('Connexion impossible. Vérifiez votre réseau.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && headers.Authorization) expireSession()
    const err = new Error(data.error || `Erreur ${res.status}`)
    err.status = res.status
    throw err
  }
  return data
}

export const api = {
  session: () => request('GET', '/api/session'),

  shared: (code) => request('GET', `/api/share/${encodeURIComponent(code)}`),

  listFamilies: () => request('GET', '/api/families'),
  createFamily: (payload) => request('POST', '/api/families', payload),
  updateFamily: (fid, payload) => request('PUT', `/api/families/${fid}`, payload),
  deleteFamily: (fid) => request('DELETE', `/api/families/${fid}`),
  newCode: (fid) => request('POST', `/api/families/${fid}/code`),

  personPhoto: (path) => request('GET', path),

  createPerson: (fid, payload) => request('POST', `/api/families/${fid}/persons`, payload),
  updatePerson: (fid, pid, payload) => request('PUT', `/api/families/${fid}/persons/${pid}`, payload),
  deletePerson: (fid, pid) => request('DELETE', `/api/families/${fid}/persons/${pid}`)
}

export const shareUrl = (code) => `${window.location.origin}/f/${code}`
export const formatCode = (code) => (code ? `${code.slice(0, 3)} ${code.slice(3)}` : '')
