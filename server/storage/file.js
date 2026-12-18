import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { httpError } from '../errors.js'

/**
 * Stockage en fichiers JSON (développement local / hébergeur avec disque).
 * Lectures/écritures sérialisées par fichier, écriture atomique (tmp + rename).
 *
 * Interface commune avec le stockage Firestore :
 *   init, listFamilies, getFamily, createFamily, updateFamily, deleteFamily, mutatePersons
 */
export function createFileStore({ dataDir, seedDir }) {
  const familiesDir = path.join(dataDir, 'families')
  const indexFile = path.join(dataDir, 'families.json')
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

  const familyFile = (fid) => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(String(fid))) throw httpError(404, 'Famille introuvable')
    return path.join(familiesDir, `${fid}.json`)
  }
  const readIndex = () => readJson(indexFile, [])
  async function readFamily(fid) {
    const fam = await readJson(familyFile(fid), null)
    if (!fam) throw httpError(404, 'Famille introuvable')
    return fam
  }

  return {
    async init() {
      try {
        await fs.access(indexFile)
      } catch {
        await fs.mkdir(dataDir, { recursive: true })
        if (seedDir && path.resolve(seedDir) !== path.resolve(dataDir)) {
          await fs.cp(seedDir, dataDir, { recursive: true }).catch(() => {})
        }
        try { await fs.access(indexFile) } catch { await writeJsonAtomic(indexFile, []) }
      }
    },

    async listFamilies() {
      const index = await readIndex()
      return Promise.all(index.map(async (meta) => {
        const fam = await readJson(familyFile(meta.id), { persons: [] })
        return { ...meta, membersCount: fam.persons.length }
      }))
    },

    getFamily: (fid) => readFamily(fid),

    async findByCode(code) {
      if (!code) return null
      return (await readIndex()).find((f) => f.code === code) || null
    },

    createFamily({ slug, nom, description }) {
      return withFileLock(indexFile, async () => {
        const index = await readIndex()
        let id = slug
        while (index.some((f) => f.id === id)) id = `${slug}-${crypto.randomUUID().slice(0, 4)}`
        const meta = { id, nom, description, createdAt: new Date().toISOString() }
        index.push(meta)
        await writeJsonAtomic(familyFile(id), { ...meta, persons: [] })
        await writeJsonAtomic(indexFile, index)
        return meta
      })
    },

    updateFamily(fid, patch) {
      return withFileLock(indexFile, () => withFileLock(familyFile(fid), async () => {
        const index = await readIndex()
        const meta = index.find((f) => f.id === fid)
        if (!meta) throw httpError(404, 'Famille introuvable')
        if (patch.nom !== undefined) meta.nom = patch.nom
        if (patch.description !== undefined) meta.description = patch.description
        if (patch.code !== undefined) meta.code = patch.code
        const fam = await readFamily(fid)
        fam.nom = meta.nom
        fam.description = meta.description
        fam.code = meta.code
        await writeJsonAtomic(familyFile(fid), fam)
        await writeJsonAtomic(indexFile, index)
        return meta
      }))
    },

    deleteFamily(fid) {
      return withFileLock(indexFile, () => withFileLock(familyFile(fid), async () => {
        const index = await readIndex()
        if (!index.some((f) => f.id === fid)) throw httpError(404, 'Famille introuvable')
        await writeJsonAtomic(indexFile, index.filter((f) => f.id !== fid))
        await fs.rm(familyFile(fid), { force: true })
        return { ok: true }
      }))
    },

    /** fn(persons) → { persons, result } ; exécuté de façon atomique. */
    mutatePersons(fid, fn) {
      return withFileLock(familyFile(fid), async () => {
        const fam = await readFamily(fid)
        const { persons, result } = await fn(fam.persons)
        fam.persons = persons
        await writeJsonAtomic(familyFile(fid), fam)
        return result
      })
    }
  }
}
