import { createStore, useStore, storage } from './store'
import { api } from './api'

/**
 * « Mes familles » : les familles qu'un visiteur a ouvertes avec un lien ou un code.
 * Mémorisées sur l'appareil uniquement, aucun compte n'est nécessaire.
 */
const KEY = 'fianakaviana.mes-familles'
const myFamilies = createStore({ list: storage.read(KEY, []) })

function persist(list) {
  storage.write(KEY, list)
  myFamilies.set({ list })
}

export function rememberFamily(family) {
  const entry = {
    code: family.code,
    id: family.id,
    nom: family.nom,
    description: family.description || '',
    membersCount: family.persons?.length ?? 0,
    openedAt: new Date().toISOString()
  }
  const rest = myFamilies.get().list.filter((f) => f.code !== family.code && f.id !== family.id)
  persist([entry, ...rest])
}

export function forgetFamily(code) {
  persist(myFamilies.get().list.filter((f) => f.code !== code))
}

export const useMyFamilies = () => useStore(myFamilies).list

/** Recharge toutes les familles mémorisées (effectifs, noms) sans changer leur ordre. */
export async function refreshMyFamilies() {
  const list = myFamilies.get().list
  const results = await Promise.allSettled(list.map((f) => api.shared(f.code)))
  let failed = 0
  const next = []
  results.forEach((r, i) => {
    const f = list[i]
    if (r.status === 'fulfilled') {
      next.push({ ...f, nom: r.value.nom, description: r.value.description || '', membersCount: r.value.persons?.length ?? f.membersCount })
    } else if (r.reason?.status === 404) {
      // le code a été changé ou la famille supprimée : on la retire
    } else {
      failed++
      next.push(f)
    }
  })
  persist(next)
  return { failed, removed: list.length - next.length }
}
