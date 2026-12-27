function clean(value) {
  return String(value || '').trim()
}

export function isPlaceholderLabel(value) {
  const text = clean(value)
  if (!text) return true
  if (/^current_timestamp$/i.test(text)) return true
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return true
  return false
}

export function readableLabel(...values) {
  for (const value of values) {
    const text = clean(value)
    if (!isPlaceholderLabel(text)) return text
  }
  return ''
}

export function tenantLabel(tenant) {
  return readableLabel(tenant?.tenantName, tenant?.appUrl, tenant?.tenantEnvIdentifier)
}

export function userDisplayName(user) {
  return readableLabel(user?.fullname, user?.username)
}

export function roleLabel(access, user) {
  return readableLabel(access?.roleName, access?.attribute1, user?.role)
}

export function settingTypeLabel(catalog) {
  return readableLabel(catalog?.settingMenuType)
}

export function menuTypeLabel(catalog) {
  const menus = Array.isArray(catalog?.menus) ? catalog.menus : []
  return readableLabel(menus.find((item) => item?.menuType)?.menuType)
}
