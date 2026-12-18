import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { rememberFamily, forgetFamily } from './myFamilies'

// cache mémoire : passer de l'arbre aux événements ne recharge pas la famille
const cache = new Map()

/** Charge une famille par son code de partage et la mémorise dans « Mes familles ». */
export function useFamily(code) {
  const key = String(code || '').toUpperCase()
  const [state, setState] = useState(() => ({
    family: cache.get(key) || null,
    loading: !cache.has(key),
    error: null
  }))

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: !s.family, error: null }))
    try {
      const family = await api.shared(key)
      cache.set(key, family)
      rememberFamily(family)
      setState({ family, loading: false, error: null })
      return family
    } catch (e) {
      if (e.status === 404) forgetFamily(key)
      setState((s) => ({ family: e.status === 404 ? null : s.family, loading: false, error: e }))
      return null
    }
  }, [key])

  useEffect(() => {
    setState({ family: cache.get(key) || null, loading: !cache.has(key), error: null })
    load()
  }, [key, load])

  return { ...state, reload: load }
}
