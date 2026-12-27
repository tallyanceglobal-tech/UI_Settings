import BrandLogo from '../components/BrandLogo.jsx'
import { navigateHash } from '../hooks/useHashRoute.js'
import { menuTypeLabel, settingTypeLabel, userDisplayName } from '../utils/displayNames.js'
import './HomePage.css'

export default function HomePage({ catalog, user, onOpenSettingsGroup }) {
  const menus = Array.isArray(catalog?.menus) ? catalog.menus : []
  const groups = Array.isArray(catalog?.settingGroups) ? catalog.settingGroups : []
  const settingLabel = settingTypeLabel(catalog)
  const menuLabel = menuTypeLabel(catalog)
  const accountName = userDisplayName(user)
  const featured = menus.slice(0, 6)
  const firstId = featured[0] ? String(featured[0].menuId) : null
  const firstName = featured[0]?.uiName || ''
  const itemCount = menus.length + groups.reduce((sum, group) => sum + (group.items || []).length, 0)

  return (
    <div className="home">
      <section
        className="home-hero"
        style={{
          ['--home-hero-image']: `url(${import.meta.env.BASE_URL}brand/login-bg.jpg)`,
        }}
      >
        <div className="home-hero-copy">
          <BrandLogo variant="full" className="brand-logo-hero home-hero-logo" />
          <h1>{accountName ? `Welcome, ${accountName}` : 'Welcome'}</h1>
          <p className="home-lead">
            {menuLabel
              ? `Open a ${menuLabel} from the side panel`
              : 'Open a menu from the side panel'}
            {settingLabel ? `, or use ${settingLabel} in the top bar.` : '.'}
          </p>
          <div className="home-cta">
            <button
              type="button"
              className="btn primary"
              disabled={!firstId}
              onClick={() => firstId && navigateHash(`/menu/${firstId}`)}
            >
              {firstName || 'Open'}
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                document.getElementById('home-modules')?.scrollIntoView({ behavior: 'smooth' })
              }}
            >
              {menuLabel || 'Browse'}
            </button>
          </div>
        </div>

        <div className="home-hero-visual" aria-hidden="true">
          <div className="orbit orbit-a" />
          <div className="orbit orbit-b" />
          <div className="hero-panel">
            <span>{accountName || menuLabel}</span>
            <strong>{itemCount}</strong>
            <small>{menuLabel || settingLabel}</small>
          </div>
        </div>
      </section>

      <section className="home-modules" id="home-modules">
        {menuLabel ? (
          <div className="home-section-head">
            <h2>{menuLabel}</h2>
          </div>
        ) : null}

        <div className="module-grid">
          {featured.map((item, index) => {
            const id = String(item.menuId)
            return (
              <button
                key={id}
                type="button"
                className="module-tile"
                style={{ animationDelay: `${index * 60}ms` }}
                onClick={() => navigateHash(`/menu/${id}`)}
              >
                <span className="module-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="module-title">{item.uiName}</span>
                <span className="module-meta">
                  <span>{item.menuType}</span>
                </span>
              </button>
            )
          })}
        </div>

        {groups.length > 0 ? (
          <>
            {settingLabel ? (
              <div className="home-section-head">
                <h2>{settingLabel}</h2>
              </div>
            ) : null}
            <div className="module-grid">
              {groups.map((group, index) => (
                <button
                  key={group.groupName}
                  type="button"
                  className="module-tile"
                  style={{ animationDelay: `${index * 60}ms` }}
                  onClick={() => onOpenSettingsGroup?.(group.groupName)}
                >
                  <span className="module-index">{String(index + 1).padStart(2, '0')}</span>
                  <span className="module-title">{group.groupName}</span>
                  <span className="module-meta">
                    <span>{group.items?.length || 0}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : null}

        {itemCount === 0 ? (
          <div className="state">No menus available for this role.</div>
        ) : null}
      </section>
    </div>
  )
}
