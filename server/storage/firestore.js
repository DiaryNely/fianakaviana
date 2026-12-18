import { initializeApp, getApps, cert, applicationDefault } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import crypto from 'node:crypto'
import { httpError } from '../errors.js'

/**
 * Stockage Firestore (production / Vercel).
 *   families/{fid}                 → { id, nom, description, createdAt }
 *   families/{fid}/persons/{pid}   → une personne
 * Accès uniquement via le SDK admin : les règles Firestore interdisent tout accès client.
 *
 * Identifiants : FIREBASE_SERVICE_ACCOUNT (JSON ou JSON encodé en base64),
 * sinon identifiants par défaut de l'environnement (GOOGLE_APPLICATION_CREDENTIALS).
 */
function credentials() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!raw) return applicationDefault()
  const json = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')
  return cert(JSON.parse(json))
}

export function createFirestoreStore() {
  if (!getApps().length) {
    initializeApp({ credential: credentials(), projectId: process.env.FIREBASE_PROJECT_ID || undefined })
  }
  const db = getFirestore()
  const families = db.collection('families')
  const personsOf = (fid) => families.doc(fid).collection('persons')

  const validFid = (fid) => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(String(fid))) throw httpError(404, 'Famille introuvable')
    return fid
  }

  return {
    async init() {},

    async listFamilies() {
      const snap = await families.orderBy('createdAt').get()
      return Promise.all(snap.docs.map(async (d) => {
        const count = await personsOf(d.id).count().get()
        return { ...d.data(), membersCount: count.data().count }
      }))
    },

    async getFamily(fid) {
      const doc = await families.doc(validFid(fid)).get()
      if (!doc.exists) throw httpError(404, 'Famille introuvable')
      const persons = await personsOf(fid).get()
      return { ...doc.data(), persons: persons.docs.map((p) => p.data()) }
    },

    async createFamily({ slug, nom, description }) {
      let id = slug
      for (;;) {
        const meta = { id, nom, description, createdAt: new Date().toISOString() }
        try {
          await families.doc(id).create(meta) // échoue si l'identifiant existe déjà
          return meta
        } catch (e) {
          if (e.code !== 6) throw e // 6 = ALREADY_EXISTS
          id = `${slug}-${crypto.randomUUID().slice(0, 4)}`
        }
      }
    },

    async updateFamily(fid, patch) {
      const ref = families.doc(validFid(fid))
      return db.runTransaction(async (t) => {
        const doc = await t.get(ref)
        if (!doc.exists) throw httpError(404, 'Famille introuvable')
        const update = {}
        if (patch.nom !== undefined) update.nom = patch.nom
        if (patch.description !== undefined) update.description = patch.description
        t.update(ref, update)
        return { ...doc.data(), ...update }
      })
    },

    async deleteFamily(fid) {
      const ref = families.doc(validFid(fid))
      if (!(await ref.get()).exists) throw httpError(404, 'Famille introuvable')
      await db.recursiveDelete(ref)
      return { ok: true }
    },

    /** Transaction : lit toutes les personnes, applique fn, n'écrit que ce qui a changé. */
    async mutatePersons(fid, fn) {
      const famRef = families.doc(validFid(fid))
      return db.runTransaction(async (t) => {
        if (!(await t.get(famRef)).exists) throw httpError(404, 'Famille introuvable')
        const snap = await t.get(personsOf(fid))
        const before = new Map(snap.docs.map((d) => [d.id, JSON.stringify(d.data())]))
        const { persons, result } = await fn(snap.docs.map((d) => d.data()))
        const keep = new Set()
        for (const p of persons) {
          keep.add(p.id)
          if (before.get(p.id) !== JSON.stringify(p)) t.set(personsOf(fid).doc(p.id), p)
        }
        for (const id of before.keys()) if (!keep.has(id)) t.delete(personsOf(fid).doc(id))
        return result
      })
    }
  }
}
