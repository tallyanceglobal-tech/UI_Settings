import {
  fetchCurrentTenant,
  fetchSettingMenus,
  fetchUserById,
  fetchUserRolePermissions,
} from '../api.js'
import { readSession } from '../auth/authStorage.js'
import GenericDao from './GenericDao.js'

let inflight = null

function signedInUserId() {
  const session = readSession()
  const userId = session?.user?.userId ?? session?.user?.user_id
  if (userId == null || userId === '') {
    throw new Error('Signed-in user id is missing from the login session.')
  }
  return userId
}

async function fetchSessionContext() {
  const user = await fetchUserById(signedInUserId())
  GenericDao.set('user', user)

  const tenant = await fetchCurrentTenant()
  GenericDao.set('tenant', tenant)

  const access = await fetchUserRolePermissions(user.userId)
  GenericDao.set('access', access)

  const menus = await fetchSettingMenus()
  GenericDao.set('menus', menus)

  return GenericDao.getAll()
}

export async function loadSessionContext({ force = false } = {}) {
  if (!force && GenericDao.hasSessionContext()) {
    return GenericDao.getAll()
  }
  if (inflight) {
    return inflight
  }

  inflight = fetchSessionContext().finally(() => {
    inflight = null
  })
  return inflight
}

export function permissionNames() {
  const access = GenericDao.get('access')
  return new Set(
    (access?.permissions || [])
      .map((row) => String(row?.perName || '').trim().toLowerCase())
      .filter(Boolean),
  )
}

export function hasPermission(perName) {
  if (!perName) return true
  return permissionNames().has(String(perName).trim().toLowerCase())
}

export function isPermissionReadOnly(perName) {
  if (!perName) return false
  const expected = String(perName).trim().toLowerCase()
  const access = GenericDao.get('access')
  const match = (access?.permissions || []).find(
    (row) => String(row?.perName || '').trim().toLowerCase() === expected,
  )
  return String(match?.readOnly || '').trim().toUpperCase() === 'Y'
}
