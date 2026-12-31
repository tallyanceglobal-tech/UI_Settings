import './Skeleton.css'

export function SkeletonTable({ rows = 5, cols = 6, label = 'Loading' }) {
  return (
    <div className="skel-table" role="status" aria-live="polite" aria-label={label}>
      <div className="skel-row skel-head">
        {Array.from({ length: cols }, (_, i) => (
          <span key={i} className="skel-bar" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="skel-row">
          {Array.from({ length: cols }, (_, c) => (
            <span key={c} className="skel-bar" style={{ width: `${55 + ((r * 7 + c * 13) % 40)}%` }} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function SkeletonPage({ label = 'Loading' }) {
  return (
    <div className="skel-page" role="status" aria-live="polite" aria-label={label}>
      <div className="skel-page-head">
        <span className="skel-bar skel-kicker" />
        <span className="skel-bar skel-title" />
      </div>
      <div className="skel-filters">
        <span className="skel-bar skel-field" />
        <span className="skel-bar skel-field" />
        <span className="skel-bar skel-field" />
      </div>
      <SkeletonTable label={label} />
    </div>
  )
}
