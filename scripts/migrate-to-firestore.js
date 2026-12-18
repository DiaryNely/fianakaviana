// Copie data/ (fichiers JSON) vers Firestore. Idempotent : peut être relancé.
// Usage : FIREBASE_SERVICE_ACCOUNT='<json ou base64>' npm run migrate:firestore
//     ou  GOOGLE_APPLICATION_CREDENTIALS=chemin/cle.json FIREBASE_PROJECT_ID=... npm run migrate:firestore
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createFirestoreStore } from '../server/storage/firestore.js'
import { getFirestore } from 'firebase-admin/firestore'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data')
createFirestoreStore() // initialise l'application admin
const db = getFirestore()

const index = JSON.parse(await fs.readFile(path.join(root, 'families.json'), 'utf8'))
for (const meta of index) {
  const fam = JSON.parse(await fs.readFile(path.join(root, 'families', `${meta.id}.json`), 'utf8'))
  const batch = db.batch()
  batch.set(db.collection('families').doc(meta.id), {
    id: meta.id, nom: meta.nom, description: meta.description || '', createdAt: meta.createdAt
  })
  for (const p of fam.persons) batch.set(db.collection('families').doc(meta.id).collection('persons').doc(p.id), p)
  await batch.commit()
  console.log(`✓ ${meta.id} : ${fam.persons.length} personne(s)`)
}
console.log('Migration terminée.')
