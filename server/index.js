import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..')
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data')
const FAMILIES_DIR = path.join(DATA_DIR, 'families')
const INDEX_FILE = path.join(DATA_DIR, 'families.json')
const DIST_DIR = path.join(ROOT, 'dist')

const ADMIN_USER = process.env.ADMIN_USER || 'admin'
const ADMIN_PASS = process.env.ADMIN_PASS || 'admin123'
const MAX_BODY = 6 * 1024 * 1024

const sessions = new Set()

/* ------------------------------------------------------------------ */
/* Stockage JSON : lectures/écritures sérialisées par fichier,         */
/* écriture atomique (tmp + rename) pour éviter toute corruption.      */
/* ------------------------------------------------------------------ */

const queues = new Map()
function withFileLock(file, task) {
  const prev = queues.get(file) || Promise.resolve()
  const run = prev.then(task, task)
  queues.set(file, run.catch(() => {}))
  return run
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'))
  } catch (e) {
    if (e.code === 'ENOENT' && fallback !== undefined) return fallback
    throw e
  }
}

async function writeJsonAtomic(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
  await fs.rename(tmp, file)
}

const familyFile = (fid) => path.join(FAMILIES_DIR, `${fid}.json`)

async function readIndex() { return readJson(INDEX_FILE, []) }
async function readFamily(fid) {
  const fam = await readJson(familyFile(fid), null)
  if (!fam) throw httpError(404, 'Famille introuvable')
  return fam
}

/* ------------------------------------------------------------------ */
/* Cohérence généalogique                                              */
/* ------------------------------------------------------------------ */

function httpError(status, message) {
  const e = new Error(message)
  e.status = status
  return e
}

function normalizePerson(input, id) {
  const str = (v) => (typeof v === 'string' ? v.trim() : '')
  const dateOrNull = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
  const p = {
    id,
    nom: str(input.nom),
    prenom: str(input.prenom),
    genre: input.genre === 'F' ? 'F' : 'M',
    photo: typeof input.photo === 'string' && input.photo.startsWith('data:image/') ? input.photo : null,
    dateNaissance: dateOrNull(input.dateNaissance),
    dateDeces: dateOrNull(input.dateDeces),
    telephone: str(input.telephone),
    adresse: str(input.adresse),
    pereId: input.pereId || null,
    mereId: input.mereId || null,
    conjointIds: Array.isArray(input.conjointIds) ? [...new Set(input.conjointIds.filter(Boolean))] : []
  }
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

async function listFamilies() {
  const index = await readIndex()
  return Promise.all(index.map(async (meta) => {
    const fam = await readJson(familyFile(meta.id), { persons: [] })
    return { ...meta, membersCount: fam.persons.length }
  }))
}

async function createFamily(body) {
  const nom = (body.nom || '').trim()
  if (!nom) throw httpError(400, 'Le nom de la famille est obligatoire')
  return withFileLock(INDEX_FILE, async () => {
    const index = await readIndex()
    let id = slugify(nom)
    while (index.some((f) => f.id === id)) id = `${slugify(nom)}-${crypto.randomUUID().slice(0, 4)}`
    const meta = { id, nom, description: (body.description || '').trim(), createdAt: new Date().toISOString() }
    index.push(meta)
    await writeJsonAtomic(familyFile(id), { ...meta, persons: [] })
    await writeJsonAtomic(INDEX_FILE, index)
    return meta
  })
}

async function updateFamily(fid, body) {
  return withFileLock(INDEX_FILE, () => withFileLock(familyFile(fid), async () => {
    const index = await readIndex()
    const meta = index.find((f) => f.id === fid)
    if (!meta) throw httpError(404, 'Famille introuvable')
    if (body.nom !== undefined) {
      const nom = String(body.nom).trim()
      if (!nom) throw httpError(400, 'Le nom de la famille est obligatoire')
      meta.nom = nom
    }
    if (body.description !== undefined) meta.description = String(body.description).trim()
    const fam = await readFamily(fid)
    fam.nom = meta.nom
    fam.description = meta.description
    await writeJsonAtomic(familyFile(fid), fam)
    await writeJsonAtomic(INDEX_FILE, index)
    return meta
  }))
}

async function deleteFamily(fid) {
  return withFileLock(INDEX_FILE, async () => {
    const index = await readIndex()
    if (!index.some((f) => f.id === fid)) throw httpError(404, 'Famille introuvable')
    await writeJsonAtomic(INDEX_FILE, index.filter((f) => f.id !== fid))
    await fs.rm(familyFile(fid), { force: true })
    return { ok: true }
  })
}

async function savePerson(fid, pid, body) {
  return withFileLock(familyFile(fid), async () => {
    const fam = await readFamily(fid)
    const id = pid || `p-${crypto.randomUUID().slice(0, 8)}`
    if (pid && !fam.persons.some((p) => p.id === pid)) throw httpError(404, 'Personne introuvable')
    const person = normalizePerson(body, id)
    assertRelationsCoherentes(fam.persons.filter((p) => p.id !== id), person)
    if (pid) {
      fam.persons = fam.persons.map((p) => (p.id === pid ? person : p))
    } else {
      fam.persons.push(person)
    }
    syncConjoints(fam.persons, person)
    applyChildren(fam.persons, person, body.childrenIds)
    await writeJsonAtomic(familyFile(fid), fam)
    return person
  })
}

async function deletePerson(fid, pid) {
  return withFileLock(familyFile(fid), async () => {
    const fam = await readFamily(fid)
    if (!fam.persons.some((p) => p.id === pid)) throw httpError(404, 'Personne introuvable')
    fam.persons = fam.persons.filter((p) => p.id !== pid)
    for (const p of fam.persons) {
      if (p.pereId === pid) p.pereId = null
      if (p.mereId === pid) p.mereId = null
      p.conjointIds = p.conjointIds.filter((id) => id !== pid)
    }
    await writeJsonAtomic(familyFile(fid), fam)
    return { ok: true }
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

function send(res, status, data) {
  const body = JSON.stringify(data)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(body)
}

function requireAdmin(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token || !sessions.has(token)) throw httpError(401, 'Authentification administrateur requise')
}

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
}

async function serveStatic(req, res) {
  try {
    let filePath = path.join(DIST_DIR, decodeURIComponent(new URL(req.url, 'http://x').pathname))
    if (!filePath.startsWith(DIST_DIR)) throw httpError(403, 'Interdit')
    let stat = await fs.stat(filePath).catch(() => null)
    if (!stat || stat.isDirectory()) filePath = path.join(DIST_DIR, 'index.html')
    const content = await fs.readFile(filePath)
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' })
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

  if (parts[1] === 'login' && m === 'POST') {
    const body = await readBody(req)
    const pad = (v) => Buffer.from(String(v || '').slice(0, 64).padEnd(64))
    const okUser = crypto.timingSafeEqual(pad(body.username), pad(ADMIN_USER))
    const okPass = crypto.timingSafeEqual(pad(body.password), pad(ADMIN_PASS))
    if (!okUser || !okPass) throw httpError(401, 'Identifiants incorrects')
    const token = crypto.randomBytes(24).toString('hex')
    sessions.add(token)
    return send(res, 200, { token })
  }
  if (parts[1] === 'logout' && m === 'POST') {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
    sessions.delete(token)
    return send(res, 200, { ok: true })
  }

  if (parts[1] === 'families') {
    const fid = parts[2]
    const sub = parts[3]

    if (!fid && m === 'GET') return send(res, 200, await listFamilies())
    if (!fid && m === 'POST') { requireAdmin(req); return send(res, 201, await createFamily(await readBody(req))) }

    if (fid && !sub) {
      if (m === 'GET') return send(res, 200, await readFamily(fid))
      if (m === 'PUT') { requireAdmin(req); return send(res, 200, await updateFamily(fid, await readBody(req))) }
      if (m === 'DELETE') { requireAdmin(req); return send(res, 200, await deleteFamily(fid)) }
    }

    if (fid && sub === 'persons') {
      requireAdmin(req)
      const pid = parts[4]
      if (m === 'POST' && !pid) return send(res, 201, await savePerson(fid, null, await readBody(req)))
      if (m === 'PUT' && pid) return send(res, 200, await savePerson(fid, pid, await readBody(req)))
      if (m === 'DELETE' && pid) return send(res, 200, await deletePerson(fid, pid))
    }
  }

  throw httpError(404, 'Route inconnue')
}

// premier démarrage sur un volume vide : copie des données du dépôt
async function ensureDataSeed() {
  try {
    await fs.access(INDEX_FILE)
  } catch {
    const repoData = path.join(ROOT, 'data')
    await fs.mkdir(DATA_DIR, { recursive: true })
    if (path.resolve(repoData) !== path.resolve(DATA_DIR)) {
      await fs.cp(repoData, DATA_DIR, { recursive: true }).catch(() => {})
    }
    try { await fs.access(INDEX_FILE) } catch { await writeJsonAtomic(INDEX_FILE, []) }
  }
}

export function startApiServer(port = 3210) {
  if (globalThis.__genealogyApiServer) return globalThis.__genealogyApiServer
  ensureDataSeed().catch(console.error)
  const server = http.createServer(async (req, res) => {
    try {
      await route(req, res)
    } catch (e) {
      send(res, e.status || 500, { error: e.status ? e.message : 'Erreur serveur' })
      if (!e.status) console.error(e)
    }
  })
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
