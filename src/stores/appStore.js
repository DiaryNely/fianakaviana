import { reactive, computed } from 'vue'
import { api, setToken, getToken } from '../services/api'

const state = reactive({
  families: [],
  familiesLoaded: false,
  family: null,
  loading: false,
  error: '',
  isAdmin: Boolean(getToken())
})

const persons = computed(() => state.family?.persons || [])

async function loadFamilies(force = false) {
  if (state.familiesLoaded && !force) return
  state.loading = true
  state.error = ''
  try {
    state.families = await api.listFamilies()
    state.familiesLoaded = true
  } catch (e) {
    state.error = e.message
  } finally {
    state.loading = false
  }
}

async function openFamily(fid, force = false) {
  if (state.family?.id === fid && !force) return
  state.loading = true
  state.error = ''
  try {
    state.family = await api.getFamily(fid)
  } catch (e) {
    state.error = e.message
    state.family = null
  } finally {
    state.loading = false
  }
}

const refreshFamily = () => (state.family ? openFamily(state.family.id, true) : Promise.resolve())

async function login(username, password) {
  const { token } = await api.login(username, password)
  setToken(token)
  state.isAdmin = true
}

async function logout() {
  try { await api.logout() } catch { /* session déjà expirée */ }
  setToken('')
  state.isAdmin = false
}

async function savePerson(payload, pid = null) {
  const fid = state.family.id
  const saved = pid ? await api.updatePerson(fid, pid, payload) : await api.createPerson(fid, payload)
  await refreshFamily()
  await loadFamilies(true)
  return saved
}

async function removePerson(pid) {
  await api.deletePerson(state.family.id, pid)
  await refreshFamily()
  await loadFamilies(true)
}

async function saveFamily(payload, fid = null) {
  const saved = fid ? await api.updateFamily(fid, payload) : await api.createFamily(payload)
  await loadFamilies(true)
  if (state.family?.id === fid) await refreshFamily()
  return saved
}

async function removeFamily(fid) {
  await api.deleteFamily(fid)
  if (state.family?.id === fid) state.family = null
  await loadFamilies(true)
}

function expireSession() {
  state.isAdmin = false
}

export function useAppStore() {
  return {
    state,
    persons,
    loadFamilies,
    openFamily,
    refreshFamily,
    login,
    logout,
    expireSession,
    savePerson,
    removePerson,
    saveFamily,
    removeFamily
  }
}
