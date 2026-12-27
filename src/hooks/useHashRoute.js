import { useEffect, useMemo, useState } from 'react'

function emptyRoute(view) {
  return {
    view,
    entityId: null,
    menuId: null,
    groupName: null,
    recordId: null,
    isNew: false,
  }
}

function parseHash(hash) {
  const raw = (hash || '#/home').replace(/^#/, '') || '/home'
  const path = raw.startsWith('/') ? raw : `/${raw}`
  const parts = path.split('/').filter(Boolean)

  if (parts[0] === 'entity' && parts[1]) {
    return { ...emptyRoute('entity'), entityId: String(parts[1]) }
  }
  if (parts[0] === 'menu' && parts[1]) {
    const extra = parts[2] ? decodeURIComponent(parts[2]) : ''
    return {
      ...emptyRoute('menu'),
      menuId: String(parts[1]),
      isNew: extra === 'new',
      recordId: extra && extra !== 'new' ? extra : null,
    }
  }
  if (parts[0] === 'settings' && parts[1]) {
    return {
      ...emptyRoute('settings-group'),
      groupName: decodeURIComponent(parts.slice(1).join('/')),
    }
  }
  if (parts[0] === 'settings') {
    return emptyRoute('settings')
  }
  return emptyRoute('home')
}

export function navigateHash(to) {
  const next = to.startsWith('#') ? to : `#${to.startsWith('/') ? to : `/${to}`}`
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    return
  }
  window.location.hash = next
}

export default function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash || '#/home')

  useEffect(() => {
    if (!window.location.hash) {
      window.location.hash = '#/home'
    }
    const onHash = () => setHash(window.location.hash || '#/home')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  return useMemo(() => parseHash(hash), [hash])
}
