import { useEffect, useMemo, useState } from 'react'

function parseHash(hash) {
  const raw = (hash || '#/home').replace(/^#/, '') || '/home'
  const path = raw.startsWith('/') ? raw : `/${raw}`
  const parts = path.split('/').filter(Boolean)

  if (parts[0] === 'entity' && parts[1]) {
    return { view: 'entity', entityId: String(parts[1]) }
  }
  return { view: 'home', entityId: null }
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
