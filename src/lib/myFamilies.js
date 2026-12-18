import { createStore, useStore, storage } from './store'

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
