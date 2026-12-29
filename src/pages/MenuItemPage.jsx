import { useEffect, useState } from 'react'
import { fetchUiConfig } from '../api.js'
import DynamicEntityForm from '../components/DynamicEntityForm.jsx'
import GenericDao from '../dao/GenericDao.js'
import { hasPermission } from '../dao/sessionBootstrap.js'
import { navigateHash } from '../hooks/useHashRoute.js'
import { childEntities } from '../utils/entityRelations.js'
import { isCoreLookupMenu } from '../utils/coreLookup.js'
import CoreLookupPage from './CoreLookupPage.jsx'
import EntityListPage from './EntityListPage.jsx'
import WorkspacePage from './WorkspacePage.jsx'
import './SettingsCatalogPage.css'

function findMenuItem(menuId) {
  const catalog = GenericDao.get('menus') || {}
  const top = (catalog.menus || []).find((item) => String(item.menuId) === String(menuId))
  if (top) return top
  for (const group of catalog.settingGroups || []) {
    const match = (group.items || []).find((item) => String(item.menuId) === String(menuId))
    if (match) return match
  }
  return null
}

function normalizeName(value) {
  return String(value || '')
    .trim()
    .replace(/[\s-]+/g, '_')
    .toUpperCase()
}

function entityNames(entity) {
  return [entity?.entityName, entity?.prompt, entity?.name]
}

function namesMatch(candidate, target) {
  const left = normalizeName(candidate)
  if (!left || !target) return false
  if (left === target) return true
  if (left.replace(/_/g, '') === target.replace(/_/g, '')) return true
  const leftTokens = left.split('_').filter(Boolean)
  const targetTokens = target.split('_').filter(Boolean)
  if (targetTokens.length === 1 && leftTokens[leftTokens.length - 1] === targetTokens[0]) {
    return true
  }
  if (leftTokens.length === 1 && targetTokens[targetTokens.length - 1] === leftTokens[0]) {
    return true
  }
  return false
}

function matchUiConfig(catalog, uiName) {
  const list = Array.isArray(catalog) ? catalog : catalog ? [catalog] : []
  const target = normalizeName(uiName)
  const exact = list.find((entity) =>
    entityNames(entity).some((name) => normalizeName(name) === target),
  )
  if (exact) return exact
  return (
    list.find((entity) => entityNames(entity).some((name) => namesMatch(name, target))) ||
    null
  )
}

export default function MenuItemPage({
  menuId,
  recordId = null,
  isNew = false,
  sectionId = null,
  lineId = null,
  childRecordId = null,
  childIsNew = false,
}) {
  const item = findMenuItem(menuId)
  const [catalog, setCatalog] = useState([])
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(Boolean(item))

  useEffect(() => {
    const current = findMenuItem(menuId)
    if (!current) {
      setConfig(null)
      setCatalog([])
      setLoading(false)
      return undefined
    }
    if (isCoreLookupMenu(current)) {
      setConfig(null)
      setCatalog([])
      setLoading(false)
      return undefined
    }
    let cancelled = false
    async function loadConfig() {
      setLoading(true)
      try {
        const data = await fetchUiConfig()
        const list = Array.isArray(data) ? data : data ? [data] : []
        if (!cancelled) {
          setCatalog(list)
          setConfig(matchUiConfig(list, current.uiName))
        }
      } catch {
        if (!cancelled) {
          setCatalog([])
          setConfig(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadConfig()
    return () => {
      cancelled = true
    }
  }, [menuId])

  if (!item) {
    return <div className="state">Menu item not found or not permitted.</div>
  }

  if (!hasPermission(item.perName)) {
    return <div className="state error">You do not have permission to open this option.</div>
  }

  if (isCoreLookupMenu(item)) {
    return (
      <CoreLookupPage
        menuId={menuId}
        lookupType={recordId}
        perName={item.perName}
      />
    )
  }

  if (loading) {
    return <div className="state">Loading {item.uiName}…</div>
  }

  if (config) {
    const listPath = `/menu/${menuId}`
    const children = childEntities(catalog, config)
    if (isNew) {
      return (
        <DynamicEntityForm
          key={`${config.configEntityId || item.menuId}-new`}
          config={config}
          recordId=""
          onBack={() => navigateHash(listPath)}
          onSaved={(nextId) => {
            if (children.length && nextId) {
              navigateHash(`/menu/${menuId}/${encodeURIComponent(nextId)}`)
              return
            }
            navigateHash(listPath)
          }}
        />
      )
    }
    if (recordId && children.length) {
      return (
        <WorkspacePage
          key={`${config.configEntityId}-${recordId}`}
          menuId={menuId}
          config={config}
          catalog={catalog}
          recordId={recordId}
          sectionId={sectionId}
          lineId={lineId}
          childRecordId={childRecordId}
          childIsNew={childIsNew}
        />
      )
    }
    if (recordId) {
      return (
        <DynamicEntityForm
          key={`${config.configEntityId || item.menuId}-${recordId}`}
          config={config}
          recordId={recordId}
          onBack={() => navigateHash(listPath)}
          onSaved={() => navigateHash(listPath)}
        />
      )
    }
    return (
      <EntityListPage
        key={config.configEntityId || item.menuId}
        config={config}
        menuId={menuId}
        firstTabOnly={children.length > 0}
      />
    )
  }

  return (
    <section className="menu-item-page">
      <h2>{item.uiName}</h2>
      <p className="menu-item-empty">No records found.</p>
    </section>
  )
}
