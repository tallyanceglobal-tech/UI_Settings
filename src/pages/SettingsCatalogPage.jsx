import { useEffect } from 'react'
import { navigateHash } from '../hooks/useHashRoute.js'
import GenericDao from '../dao/GenericDao.js'
import { settingTypeLabel } from '../utils/displayNames.js'
import './SettingsCatalogPage.css'

export default function SettingsCatalogPage({ groupName, overlayRef, label, onClose }) {
  const catalog = GenericDao.get('menus') || {}
  const groups = Array.isArray(catalog.settingGroups) ? catalog.settingGroups : []
  const dialogLabel = label || settingTypeLabel(catalog)

  useEffect(() => {
    if (!groupName) return
    const node = document.getElementById(`settings-group-${groupName}`)
    node?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [groupName])

  function openItem(menuId) {
    onClose?.()
    navigateHash(`/menu/${menuId}`)
  }

  return (
    <div
      ref={overlayRef}
      className="settings-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={dialogLabel || undefined}
    >
      {groups.length === 0 ? (
        <div className="settings-board-empty-state">No records found.</div>
      ) : (
        <div className="settings-board">
          {groups.map((group) => {
            const items = Array.isArray(group.items) ? group.items : []
            const focused = groupName && group.groupName === groupName
            return (
              <section
                key={group.groupName}
                id={`settings-group-${group.groupName}`}
                className={`settings-board-group${focused ? ' is-focused' : ''}`}
              >
                <h2>{group.groupName}</h2>
                {items.length === 0 ? (
                  <p className="settings-board-empty">No records found.</p>
                ) : (
                  <ul>
                    {items.map((item) => (
                      <li key={item.menuId}>
                        <button type="button" onClick={() => openItem(item.menuId)}>
                          {item.uiName}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
