import './BrandLogo.css'

/**
 * Tallyance brand mark.
 * - full: logo wordmark (+ icon)
 * - mark: compact icon-friendly crop for collapsed sidebar / favicon-like spots
 */
export default function BrandLogo({
  variant = 'full',
  className = '',
  alt = 'Tallyance Global',
}) {
  const src =
    variant === 'mark'
      ? `${import.meta.env.BASE_URL}brand/tallyance-logo.jpg`
      : `${import.meta.env.BASE_URL}brand/tallyance-logo.jpg`

  return (
    <img
      className={`brand-logo brand-logo-${variant}${className ? ` ${className}` : ''}`}
      src={src}
      alt={alt}
      draggable={false}
    />
  )
}
