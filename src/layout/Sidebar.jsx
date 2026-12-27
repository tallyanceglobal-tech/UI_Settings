import BrandLogo from '../components/BrandLogo.jsx'
import { moduleIcon } from '../components/NavIcons.jsx'
import { navigateHash } from '../hooks/useHashRoute.js'
import { menuTypeLabel, tenantLabel } from '../utils/displayNames.js'
import './Sidebar.css'

function menuIcon(item) {
  return moduleIcon(`${item?.uiIcon || ''} ${item?.uiName || ''}`)
}

export default function Sidebar({
  catalog,
  tenant,
  route,
  query,
  onQueryChange,
  collapsed,
  onToggle,
}) {
  const menus = Array.isArray(catalog?.menus) ? catalog.menus : []
  const tenantName = tenantLabel(tenant)
  const sectionLabel = menuTypeLabel(catalog)

  const filteredMenus = menus.filter((item) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return String(item.uiName || '').toLowerCase().includes(q)
  })

  return (
    <aside className={`sidebar${collapsed ? ' is-collapsed' : ''}`}>
      <div className="sidebar-top">
        <button type="button" className="sidebar-brand" onClick={() => navigateHash('/home')}>
          {collapsed ? (
            <BrandLogo variant="mark" />
          ) : (
            <span className="sidebar-brand-stack">
              <BrandLogo variant="full" />
              {tenantName ? <small>{tenantName}</small> : null}
            </span>
          )}
        </button>
        <button
          type="button"
          className="sidebar-collapse"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
          title={collapsed ? 'Expand menu' : 'Collapse menu'}
        >
          {collapsed ? '»' : '«'}
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Main">
        {!collapsed ? (
          <div className="nav-section">
            {sectionLabel ? <p className="nav-section-label">{sectionLabel}</p> : null}
            <input
              className="nav-search"
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder={sectionLabel ? `Search ${sectionLabel}` : 'Search'}
              aria-label={sectionLabel ? `Search ${sectionLabel}` : 'Search'}
            />
          </div>
        ) : (
          <div className="nav-section-divider" aria-hidden="true" />
        )}

        <div className="nav-scroll">
          {filteredMenus.map((item) => {
            const id = String(item.menuId)
            const active = route.view === 'menu' && route.menuId === id
            const Icon = menuIcon(item)
            return (
              <button
                key={id}
                type="button"
                className={`nav-item${active ? ' active' : ''}`}
                title={item.uiName}
                onClick={() => navigateHash(`/menu/${id}`)}
              >
                <span className="nav-icon-wrap" aria-hidden="true">
                  <Icon />
                </span>
                {!collapsed ? (
                  <span className="nav-item-copy">
                    <span className="nav-item-title">{item.uiName}</span>
                    <span className="nav-item-sub">{item.menuType}</span>
                  </span>
                ) : null}
              </button>
            )
          })}

          {!collapsed && filteredMenus.length === 0 ? (
            <p className="nav-empty">No menus available</p>
          ) : null}
        </div>
      </nav>
    </aside>
  )
}
