import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { IconSettings } from '../components/NavIcons.jsx'
import GenericDao from '../dao/GenericDao.js'
import useHashRoute, { navigateHash } from '../hooks/useHashRoute.js'
import HomePage from '../pages/HomePage.jsx'
import MenuItemPage from '../pages/MenuItemPage.jsx'
import SettingsCatalogPage from '../pages/SettingsCatalogPage.jsx'
import Sidebar from './Sidebar.jsx'
import { SubnavSlotContext } from './subnavSlot.js'
import {
  menuTypeLabel,
  roleLabel as readableRoleLabel,
  settingTypeLabel,
  tenantLabel,
  userDisplayName,
} from '../utils/displayNames.js'
import './AppShell.css'

function findMenuItem(catalog, menuId) {
  const top = (catalog?.menus || []).find((item) => String(item.menuId) === String(menuId))
  if (top) return top
  for (const group of catalog?.settingGroups || []) {
    const match = (group.items || []).find((item) => String(item.menuId) === String(menuId))
    if (match) return match
  }
  return null
}

function isSettingsRoute(route) {
  return route?.view === 'settings' || route?.view === 'settings-group'
}

function contentHash(route) {
  if (route?.view === 'menu' && route.menuId) {
    if (route.isNew) return `/menu/${route.menuId}/new`
    if (route.recordId) {
      let path = `/menu/${route.menuId}/${encodeURIComponent(route.recordId)}`
      if (route.sectionId) path += `/${encodeURIComponent(route.sectionId)}`
      if (route.lineId) path += `/${encodeURIComponent(route.lineId)}`
      if (route.childIsNew) path += '/new'
      else if (route.childRecordId) path += `/${encodeURIComponent(route.childRecordId)}`
      return path
    }
    return `/menu/${route.menuId}`
  }
  if (route?.view === 'entity' && route.entityId) return `/entity/${route.entityId}`
  return '/home'
}

const HOME_ROUTE = {
  view: 'home',
  entityId: null,
  menuId: null,
  groupName: null,
  recordId: null,
  isNew: false,
  sectionId: null,
  lineId: null,
  childRecordId: null,
  childIsNew: false,
}

export default function AppShell() {
  const { user, tenant, access, logout } = useAuth()
  const route = useHashRoute()
  const catalog = GenericDao.get('menus') || { menus: [], settingGroups: [] }
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [subnavSlot, setSubnavSlot] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(() => isSettingsRoute(route))
  const [settingsGroup, setSettingsGroup] = useState(() =>
    route.view === 'settings-group' ? route.groupName : null,
  )
  const lastContentRef = useRef(isSettingsRoute(route) ? HOME_ROUTE : route)
  const gearRef = useRef(null)
  const overlayRef = useRef(null)
  const settingGroups = Array.isArray(catalog.settingGroups) ? catalog.settingGroups : []
  const settingLabel = settingTypeLabel(catalog)
  const roleLabel = readableRoleLabel(access, user)
  const tenantName = tenantLabel(tenant)
  const accountName = userDisplayName(user)
  const menuSectionLabel = menuTypeLabel(catalog)
  const contentRoute = isSettingsRoute(route) ? lastContentRef.current : route
  const workspaceOpen =
    contentRoute.view === 'menu' && Boolean(contentRoute.recordId) && !contentRoute.isNew

  useEffect(() => {
    if (isSettingsRoute(route)) {
      setSettingsOpen(true)
      setSettingsGroup(route.view === 'settings-group' ? route.groupName : null)
      return
    }
    lastContentRef.current = route
    setSettingsOpen(false)
    setSettingsGroup(null)
  }, [route])

  useEffect(() => {
    if (workspaceOpen) {
      setCollapsed(true)
      return
    }
    setCollapsed(false)
  }, [workspaceOpen])

  function restoreContentHash() {
    if (isSettingsRoute(route)) {
      navigateHash(contentHash(lastContentRef.current))
    }
  }

  function closeSettings() {
    setSettingsOpen(false)
    setSettingsGroup(null)
    restoreContentHash()
  }

  function openSettings(groupName = null) {
    setSettingsGroup(groupName)
    setSettingsOpen(true)
  }

  function toggleSettings() {
    if (settingsOpen) {
      closeSettings()
      return
    }
    openSettings(null)
  }

  useEffect(() => {
    if (!settingsOpen) return undefined

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeSettings()
      }
    }

    function onPointerDown(event) {
      const target = event.target
      if (gearRef.current?.contains(target)) return
      if (overlayRef.current?.contains(target)) return
      closeSettings()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onPointerDown)
    }
  }, [settingsOpen, route])

  const selectedMenu = useMemo(
    () => (contentRoute.view === 'menu' ? findMenuItem(catalog, contentRoute.menuId) : null),
    [catalog, contentRoute],
  )

  const title = (() => {
    if (contentRoute.view === 'home') return 'Home'
    if (contentRoute.view === 'menu') return selectedMenu?.uiName || menuSectionLabel || ''
    return tenantName
  })()

  return (
    <div className={`app-frame${settingsOpen ? ' is-settings-open' : ''}${workspaceOpen ? ' is-workspace' : ''}`}>
      <Sidebar
        catalog={catalog}
        tenant={tenant}
        route={contentRoute}
        query={query}
        onQueryChange={setQuery}
        collapsed={collapsed}
        onToggle={() => setCollapsed((v) => !v)}
      />
      {workspaceOpen ? <div className="app-subnav-slot" ref={setSubnavSlot} /> : null}

      <div className="app-main">
        <header className="app-topbar">
          <div>
            {tenantName ? <p className="app-topbar-kicker">{tenantName}</p> : null}
            <h1 className="app-topbar-title">{title}</h1>
          </div>

          <div className="app-topbar-right">
            {roleLabel ? <p className="app-topbar-role">{roleLabel}</p> : null}
            {settingGroups.length > 0 ? (
              <button
                ref={gearRef}
                type="button"
                className={`topbar-icon-btn${settingsOpen ? ' is-active' : ''}`}
                aria-label={settingLabel || undefined}
                title={settingLabel || undefined}
                aria-pressed={settingsOpen}
                aria-expanded={settingsOpen}
                aria-haspopup="dialog"
                onClick={toggleSettings}
              >
                <IconSettings />
              </button>
            ) : null}
            <div className="topbar-user" tabIndex={0}>
              <span className="topbar-user-avatar" aria-hidden="true">
                {(accountName || '?').slice(0, 1).toUpperCase()}
              </span>
              <div className="topbar-user-panel" role="menu" aria-label={accountName || undefined}>
                <div className="topbar-user-meta">
                  {accountName ? <strong>{accountName}</strong> : null}
                  {roleLabel ? <small>{roleLabel}</small> : null}
                </div>
                <button
                  type="button"
                  className="btn ghost topbar-logout"
                  role="menuitem"
                  onClick={logout}
                >
                  Log out
                </button>
              </div>
            </div>
          </div>
        </header>

        <div className="app-stage">
          <main className="app-content">
            <div className="app-page" inert={settingsOpen || undefined} aria-hidden={settingsOpen || undefined}>
              {contentRoute.view === 'home' ? (
                <HomePage catalog={catalog} user={user} onOpenSettingsGroup={openSettings} />
              ) : null}

              {contentRoute.view === 'menu' ? (
                <SubnavSlotContext.Provider value={workspaceOpen ? subnavSlot : null}>
                <MenuItemPage
                  menuId={contentRoute.menuId}
                  recordId={contentRoute.recordId}
                  isNew={contentRoute.isNew}
                  sectionId={contentRoute.sectionId}
                  lineId={contentRoute.lineId}
                  childRecordId={contentRoute.childRecordId}
                  childIsNew={contentRoute.childIsNew}
                />
                </SubnavSlotContext.Provider>
              ) : null}

              {contentRoute.view === 'entity' ? (
                <div className="state">Choose an item from the side menu.</div>
              ) : null}
            </div>
          </main>

          {settingsOpen ? (
            <SettingsCatalogPage
              overlayRef={overlayRef}
              groupName={settingsGroup}
              label={settingLabel}
              onClose={closeSettings}
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}
