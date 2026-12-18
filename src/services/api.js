let authToken = sessionStorage.getItem('genea_token') || ''

export function setToken(token) {
  authToken = token || ''
  if (token) sessionStorage.setItem('genea_token', token)
  else sessionStorage.removeItem('genea_token')
}

let onUnauthorized = () => {}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

export function getToken() {
  return authToken
}

async function request(method, url, body) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (authToken) headers.Authorization = `Bearer ${authToken}`
  const res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && authToken) {
      setToken('')
      onUnauthorized()
    }
    throw new Error(data.error || `Erreur ${res.status}`)
  }
  return data
}

export const api = {
  login: (username, password) => request('POST', '/api/login', { username, password }),
  session: () => request('GET', '/api/session'),
  logout: () => request('POST', '/api/logout'),
  listFamilies: () => request('GET', '/api/families'),
  getFamily: (fid) => request('GET', `/api/families/${fid}`),
  createFamily: (payload) => request('POST', '/api/families', payload),
  updateFamily: (fid, payload) => request('PUT', `/api/families/${fid}`, payload),
  deleteFamily: (fid) => request('DELETE', `/api/families/${fid}`),
  createPerson: (fid, payload) => request('POST', `/api/families/${fid}/persons`, payload),
  updatePerson: (fid, pid, payload) => request('PUT', `/api/families/${fid}/persons/${pid}`, payload),
  deletePerson: (fid, pid) => request('DELETE', `/api/families/${fid}/persons/${pid}`)
}
