import BrandLogo from '../components/BrandLogo.jsx'
import { IconHome, moduleIcon } from '../components/NavIcons.jsx'
import { navigateHash } from '../hooks/useHashRoute.js'
import { moduleLabel } from '../utils/moduleLabel.js'
import './Sidebar.css'

export default function Sidebar({
  entities,
  route,
  query,
  onQueryChange,
  collapsed,
  onToggle,
}) {
  const filtered = entities.filter((e) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    const label = moduleLabel(e).toLowerCase()
    return label.includes(q)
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
              <small>Workspace</small>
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
        <button
          type="button"
          className={`nav-item${route.view === 'home' ? ' active' : ''}`}
          onClick={() => navigateHash('/home')}
          title="Home"
        >
          <span className="nav-icon-wrap" aria-hidden="true">
            <IconHome />
          </span>
          {!collapsed ? (
            <span className="nav-item-copy">
              <span className="nav-item-title">Home</span>
              <span className="nav-item-sub">Overview</span>
            </span>
          ) : null}
        </button>

        {!collapsed ? (
          <div className="nav-section">
            <p className="nav-section-label">Modules</p>
            <input
              className="nav-search"
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search modules"
              aria-label="Search modules"
            />
          </div>
        ) : (
          <div className="nav-section-divider" aria-hidden="true" />
        )}

        <div className="nav-scroll">
          {filtered.map((entity) => {
            const id = String(entity.configEntityId)
            const active = route.view === 'entity' && route.entityId === id
            const label = moduleLabel(entity)
            const Icon = moduleIcon(id + label)
            const sections = Array.isArray(entity.tabs)
              ? entity.tabs.filter((t) => t.visible !== 'N').length
              : 0

            return (
              <button
                key={id}
                type="button"
                className={`nav-item${active ? ' active' : ''}`}
                title={label}
                onClick={() => navigateHash(`/entity/${id}`)}
              >
                <span className="nav-icon-wrap" aria-hidden="true">
                  <Icon />
                </span>
                {!collapsed ? (
                  <span className="nav-item-copy">
                    <span className="nav-item-title">{label}</span>
                    <span className="nav-item-sub">
                      {sections > 0
                        ? `${sections} ${sections === 1 ? 'tab' : 'tabs'}`
                        : 'Module'}
                    </span>
                  </span>
                ) : null}
              </button>
            )
          })}
          {!collapsed && filtered.length === 0 ? (
            <p className="nav-empty">No modules match</p>
          ) : null}
        </div>
      </nav>
    </aside>
  )
}
