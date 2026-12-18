import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { httpError } from './errors.js'
import { createFileStore } from './storage/file.js'
import { requireAdmin } from './auth.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..')

// .env.local (réglages de développement) prime sur .env ; l'environnement réel prime sur les deux
for (const f of ['.env.local', '.env']) {
  try { process.loadEnvFile(path.join(ROOT, f)) } catch { /* fichier absent */ }
}

const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data')
const DIST_DIR = path.join(ROOT, 'dist')

const MAX_BODY = 6 * 1024 * 1024

/* ------------------------------------------------------------------ */
/* Stockage : fichiers JSON (défaut) ou Firestore (STORAGE_DRIVER).    */
/* ------------------------------------------------------------------ */

const DRIVER = process.env.STORAGE_DRIVER || (process.env.FIREBASE_SERVICE_ACCOUNT ? 'firestore' : 'file')
let storePromise
function getStore() {
  storePromise ||= (async () => {
    const store = DRIVER === 'firestore'
      ? (await import('./storage/firestore.js')).createFirestoreStore()
      : createFileStore({ dataDir: DATA_DIR, seedDir: path.join(ROOT, 'data') })
    await store.init()
    return store
  })()
  return storePromise
}

/* ------------------------------------------------------------------ */
/* Cohérence généalogique                                              */
/* ------------------------------------------------------------------ */

/** Retire la photo HD des listes (trop lourde) et indique où la récupérer à la demande. */
function lite(p, fid, code) {
  if (!p.photoHD) return p
  const { photoHD, ...rest } = p // eslint-disable-line no-unused-vars
  return { ...rest, hd: code ? `/api/share/${code}/photo/${p.id}` : `/api/families/${fid}/persons/${p.id}/photo` }
}
const liteFamily = (fam, code) => ({ ...fam, persons: fam.persons.map((p) => lite(p, fam.id, code)) })

function normalizePerson(input, id, existing = null) {
  const str = (v) => (typeof v === 'string' ? v.trim() : '')
  const dateOrNull = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
  const p = {
    id,
    nom: str(input.nom),
    prenom: str(input.prenom),
    genre: input.genre === 'F' ? 'F' : 'M',
    photo: typeof input.photo === 'string' && input.photo.startsWith('data:image/') ? input.photo : null,
    photoHD: null,
    dateNaissance: dateOrNull(input.dateNaissance),
    dateDeces: dateOrNull(input.dateDeces),
    decede: Boolean(input.decede || dateOrNull(input.dateDeces)),
    telephone: str(input.telephone),
    adresse: str(input.adresse),
    pereId: input.pereId || null,
    mereId: input.mereId || null,
    conjointIds: Array.isArray(input.conjointIds) ? [...new Set(input.conjointIds.filter(Boolean))] : []
  }
  if (p.photo && p.photo.length > 700_000) throw httpError(400, 'Photo trop volumineuse')
  // version haute définition : stockée à part, envoyée seulement si elle change
  const hd = input.photoHD === undefined ? existing?.photoHD : input.photoHD
  if (p.photo && typeof hd === 'string' && hd.startsWith('data:image/')) {
    if (hd.length > 2_500_000) throw httpError(400, 'Photo trop volumineuse')
    p.photoHD = hd
  }
  if (!p.photoHD) delete p.photoHD
  if (!p.nom || !p.prenom) throw httpError(400, 'Le nom et le prénom sont obligatoires')
  if (p.dateNaissance && p.dateDeces && p.dateDeces < p.dateNaissance) {
    throw httpError(400, 'La date de décès ne peut pas précéder la date de naissance')
  }
  return p
}

function assertRelationsCoherentes(persons, person) {
  const byId = new Map(persons.map((p) => [p.id, p]))
  byId.set(person.id, person)
  const refs = [person.pereId, person.mereId, ...person.conjointIds]
  for (const ref of refs) {
    if (ref && !byId.has(ref)) throw httpError(400, `Relation vers une personne inexistante (${ref})`)
  }
  if (person.pereId === person.id || person.mereId === person.id) {
    throw httpError(400, 'Une personne ne peut pas être son propre parent')
  }
  if (person.conjointIds.includes(person.id)) {
    throw httpError(400, 'Une personne ne peut pas être son propre conjoint')
  }
  if (person.pereId && person.mereId && person.pereId === person.mereId) {
    throw httpError(400, 'Le père et la mère doivent être deux personnes distinctes')
  }
  // Aucun cycle : en remontant les parents depuis person, on ne doit jamais retomber sur person.
  const stack = [person.pereId, person.mereId].filter(Boolean)
  const seen = new Set()
  while (stack.length) {
    const id = stack.pop()
    if (id === person.id) throw httpError(400, 'Relation impossible : cela créerait un cycle généalogique')
    if (seen.has(id)) continue
    seen.add(id)
    const p = byId.get(id)
    if (p) stack.push(...[p.pereId, p.mereId].filter(Boolean))
  }
}

// Les conjoints sont symétriques : on répercute l'ajout/retrait chez l'autre personne.
function syncConjoints(persons, person) {
  for (const other of persons) {
    if (other.id === person.id) continue
    const linked = person.conjointIds.includes(other.id)
    const has = other.conjointIds.includes(person.id)
    if (linked && !has) other.conjointIds.push(person.id)
    if (!linked && has) other.conjointIds = other.conjointIds.filter((id) => id !== person.id)
  }
}

function applyChildren(persons, person, childrenIds) {
  if (!Array.isArray(childrenIds)) return
  const field = person.genre === 'F' ? 'mereId' : 'pereId'
  const wanted = new Set(childrenIds.filter((id) => id && id !== person.id))
  for (const child of persons) {
    if (child.id === person.id) continue
    if (wanted.has(child.id)) {
      const candidate = { ...child, [field]: person.id }
      assertRelationsCoherentes(persons, candidate)
      child[field] = person.id
    } else if (child[field] === person.id) {
      child[field] = null
    }
  }
}

/* ------------------------------------------------------------------ */
/* Handlers API                                                        */
/* ------------------------------------------------------------------ */

const slugify = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'famille'

/* Code de partage : 6 caractères sans ambiguïté de lecture (pas de 0/O, 1/I/L). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const newCode = () => Array.from(crypto.randomBytes(6), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('')
const normalizeCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '')

async function uniqueCode(store) {
  for (;;) {
    const code = newCode()
    if (!(await store.findByCode(code))) return code
  }
}

// Les familles créées avant les codes en reçoivent un à la première lecture admin.
async function listFamiliesWithCodes() {
  const store = await getStore()
  const families = await store.listFamilies()
  for (const f of families) {
    if (!f.code) f.code = (await store.updateFamily(f.id, { code: await uniqueCode(store) })).code
  }
  return families
}

async function createFamily(body) {
  const nom = (body.nom || '').trim()
  if (!nom) throw httpError(400, 'Le nom de la famille est obligatoire')
  const store = await getStore()
  const meta = await store.createFamily({ slug: slugify(nom), nom, description: String(body.description || '').trim() })
  return store.updateFamily(meta.id, { code: await uniqueCode(store) })
}

async function updateFamily(fid, body) {
  const patch = {}
  if (body.nom !== undefined) {
    patch.nom = String(body.nom).trim()
    if (!patch.nom) throw httpError(400, 'Le nom de la famille est obligatoire')
  }
  if (body.description !== undefined) patch.description = String(body.description).trim()
  return (await getStore()).updateFamily(fid, patch)
}

async function savePerson(fid, pid, body) {
  const store = await getStore()
  return store.mutatePersons(fid, (persons) => {
    const id = pid || `p-${crypto.randomUUID().slice(0, 8)}`
    if (pid && !persons.some((p) => p.id === pid)) throw httpError(404, 'Personne introuvable')
    const person = normalizePerson(body, id, persons.find((p) => p.id === id))
    assertRelationsCoherentes(persons.filter((p) => p.id !== id), person)
    const next = pid ? persons.map((p) => (p.id === pid ? person : p)) : [...persons, person]
    syncConjoints(next, person)
    applyChildren(next, person, body.childrenIds)
    return { persons: next, result: lite(person, fid) }
  })
}

async function deletePerson(fid, pid) {
  const store = await getStore()
  return store.mutatePersons(fid, (persons) => {
    if (!persons.some((p) => p.id === pid)) throw httpError(404, 'Personne introuvable')
    const next = persons.filter((p) => p.id !== pid)
    for (const p of next) {
      if (p.pereId === pid) p.pereId = null
      if (p.mereId === pid) p.mereId = null
      p.conjointIds = p.conjointIds.filter((id) => id !== pid)
    }
    return { persons: next, result: { ok: true } }
  })
}

/* ------------------------------------------------------------------ */
/* Serveur HTTP                                                        */
/* ------------------------------------------------------------------ */

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > MAX_BODY) { reject(httpError(413, 'Contenu trop volumineux')); req.destroy() }
      else chunks.push(c)
    })
    req.on('end', () => {
      if (!chunks.length) return resolve({})
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))) }
      catch { reject(httpError(400, 'JSON invalide')) }
    })
    req.on('error', reject)
  })
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com",
    "manifest-src 'self'",
    "worker-src 'self'",
    "frame-src https://fianakaviana-66607.firebaseapp.com",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'"
  ].join('; ')
}

function send(res, status, data, extra = {}) {
  const body = JSON.stringify(data)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra })
  res.end(body)
}

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp'
}

async function serveStatic(req, res) {
  try {
    let filePath = path.join(DIST_DIR, decodeURIComponent(new URL(req.url, 'http://x').pathname))
    if (filePath !== DIST_DIR && !filePath.startsWith(DIST_DIR + path.sep)) throw httpError(403, 'Interdit')
    let stat = await fs.stat(filePath).catch(() => null)
    if (!stat || stat.isDirectory()) filePath = path.join(DIST_DIR, 'index.html')
    const content = await fs.readFile(filePath)
    const ext = path.extname(filePath)
    const name = path.basename(filePath)
    // assets hashés → cache long ; service worker / manifest / html → toujours revalidés
    const cache = filePath.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache'
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': name === 'sw.js' ? 'no-cache' : cache
    })
    res.end(content)
  } catch {
    send(res, 404, { error: 'Introuvable' })
  }
}

async function route(req, res) {
  const url = new URL(req.url, 'http://x')
  const parts = url.pathname.split('/').filter(Boolean) // ['api', ...]
  const m = req.method

  if (parts[0] !== 'api') return serveStatic(req, res)

  if (parts[1] === 'session' && m === 'GET') {
    const admin = await requireAdmin(req)
    return send(res, 200, { ok: true, email: admin.email || null })
  }

  // accès visiteur : une famille par son code de partage
  if (parts[1] === 'share' && parts[2] && m === 'GET' && !parts[3]) {
    const store = await getStore()
    const meta = await store.findByCode(normalizeCode(parts[2]))
    if (!meta) throw httpError(404, 'Aucune famille ne correspond à ce code')
    return send(res, 200, liteFamily(await store.getFamily(meta.id), normalizeCode(parts[2])))
  }

  if (parts[1] === 'share' && parts[2] && parts[3] === 'photo' && parts[4] && m === 'GET') {
    const store = await getStore()
    const meta = await store.findByCode(normalizeCode(parts[2]))
    if (!meta) throw httpError(404, 'Aucune famille ne correspond à ce code')
    const person = (await store.getFamily(meta.id)).persons.find((p) => p.id === parts[4])
    return send(res, 200, { photo: person?.photoHD || person?.photo || null })
  }

  if (parts[1] === 'families') {
    const fid = parts[2]
    const sub = parts[3]

    // la liste et l'accès par identifiant sont réservés à l'admin : les visiteurs passent par un code
    if (!fid && m === 'GET') { await requireAdmin(req); return send(res, 200, await listFamiliesWithCodes()) }
    if (!fid && m === 'POST') { await requireAdmin(req); return send(res, 201, await createFamily(await readBody(req))) }

    if (fid && !sub) {
      if (m === 'GET') { await requireAdmin(req); return send(res, 200, liteFamily(await (await getStore()).getFamily(fid))) }
      if (m === 'PUT') { await requireAdmin(req); return send(res, 200, await updateFamily(fid, await readBody(req))) }
      if (m === 'DELETE') { await requireAdmin(req); return send(res, 200, await (await getStore()).deleteFamily(fid)) }
    }

    if (fid && sub === 'code' && m === 'POST') {
      await requireAdmin(req)
      const store = await getStore()
      return send(res, 200, await store.updateFamily(fid, { code: await uniqueCode(store) }))
    }

    if (fid && sub === 'persons') {
      await requireAdmin(req)
      const pid = parts[4]
      if (m === 'GET' && pid && parts[5] === 'photo') {
        const person = (await (await getStore()).getFamily(fid)).persons.find((p) => p.id === pid)
        return send(res, 200, { photo: person?.photoHD || person?.photo || null })
      }
      if (m === 'POST' && !pid) return send(res, 201, await savePerson(fid, null, await readBody(req)))
      if (m === 'PUT' && pid) return send(res, 200, await savePerson(fid, pid, await readBody(req)))
      if (m === 'DELETE' && pid) return send(res, 200, await deletePerson(fid, pid))
    }
  }

  throw httpError(404, 'Route inconnue')
}

// Gestionnaire HTTP unique : utilisé par le serveur Node et par la fonction Vercel (api/[...path].js).
export async function handler(req, res) {
  try {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v)
    await route(req, res)
  } catch (e) {
    send(res, e.status || 500, { error: e.status ? e.message : 'Erreur serveur' }, e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : {})
    if (!e.status) console.error(e)
  }
}

export function startApiServer(port = 3210) {
  if (globalThis.__genealogyApiServer) return globalThis.__genealogyApiServer
  getStore().catch(console.error)
  const server = http.createServer(handler)
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') console.warn(`[api] port ${port} déjà utilisé — serveur existant réutilisé`)
    else throw e
  })
  server.listen(port, () => console.log(`[api] Serveur JSON démarré sur http://localhost:${port}`))
  globalThis.__genealogyApiServer = server
  return server
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startApiServer(Number(process.env.PORT) || 3210)
}
