const STORAGE_KEY = 'tallyance.generic.dao'

const memory = {
  tenant: null,
  user: null,
  access: null,
  menus: null,
}

function readStore() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...memory }
    Object.assign(memory, JSON.parse(raw))
    return { ...memory }
  } catch {
    return { ...memory }
  }
}

function writeStore(next) {
  readStore()
  Object.assign(memory, next)
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(memory))
}

export const GenericDao = {
  get(key) {
    return readStore()[key] ?? null
  },

  set(key, value) {
    writeStore({ [key]: value })
    return value
  },

  getAll() {
    return readStore()
  },

  clear() {
    memory.tenant = null
    memory.user = null
    memory.access = null
    memory.menus = null
    sessionStorage.removeItem(STORAGE_KEY)
  },

  hasSessionContext() {
    const store = readStore()
    return Boolean(store.tenant && store.user && store.access && store.menus)
  },
}

export default GenericDao
