import BrandLogo from '../components/BrandLogo.jsx'
import { navigateHash } from '../hooks/useHashRoute.js'
import { moduleLabel } from '../utils/moduleLabel.js'
import './HomePage.css'

export default function HomePage({ entities, user }) {
  const featured = entities.slice(0, 6)
  const firstId = entities[0] ? String(entities[0].configEntityId) : null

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
          <h1>
            Configure every screen
            <span> from one live catalog.</span>
          </h1>
          <p className="home-lead">
            Welcome{user?.username ? `, ${user.username}` : ''}. Choose a module from the side menu
            or open one of the featured workspaces below.
          </p>
          <div className="home-cta">
            <button
              type="button"
              className="btn primary"
              disabled={!firstId}
              onClick={() => firstId && navigateHash(`/entity/${firstId}`)}
            >
              Open first module
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                document.getElementById('home-modules')?.scrollIntoView({ behavior: 'smooth' })
              }}
            >
              Browse modules
            </button>
          </div>
        </div>

        <div className="home-hero-visual" aria-hidden="true">
          <div className="orbit orbit-a" />
          <div className="orbit orbit-b" />
          <div className="hero-panel">
            <span>Your workspace</span>
            <strong>{entities.length}</strong>
            <small>modules available</small>
          </div>
        </div>
      </section>

      <section className="home-modules" id="home-modules">
          <div className="home-section-head">
          <h2>Featured modules</h2>
          <p>Open a workspace to view and update its details.</p>
        </div>

        <div className="module-grid">
          {featured.map((entity, index) => {
            const id = String(entity.configEntityId)
            const label = moduleLabel(entity)
            const tabCount = Array.isArray(entity.tabs) ? entity.tabs.length : 0
            return (
              <button
                key={id}
                type="button"
                className="module-tile"
                style={{ animationDelay: `${index * 60}ms` }}
                onClick={() => navigateHash(`/entity/${id}`)}
              >
                <span className="module-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="module-title">{label}</span>
                <span className="module-meta">
                  <span>
                    {tabCount} {tabCount === 1 ? 'section' : 'sections'}
                  </span>
                </span>
              </button>
            )
          })}
        </div>

        {entities.length === 0 ? (
          <div className="state">No modules available yet.</div>
        ) : null}
      </section>
    </div>
  )
}
