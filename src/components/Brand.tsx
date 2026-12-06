import type { ReactNode } from 'react'
import { Link } from 'react-router'
import config from '../../site.config'
import { Icon } from './Icons'

/**
 * The only place the brand mark lives. There is no NRB logo file in the project, so this is a typographic
 * wordmark with a hexagon; replace this one component when NRB supplies artwork.
 */
export function Wordmark({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="wordmark" aria-label={`${config.brand} home`}>
      <svg className="wordmark-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <path d="M16 2.5 27.6 9.25v13.5L16 29.5 4.4 22.75V9.25Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="16" cy="16" r="4.5" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
      <span>
        {config.brand}
        <small>CONE-AND-THREAD FITTINGS</small>
      </span>
    </Link>
  )
}

export function ThemeToggle({ theme, onToggle }: { theme: 'dark' | 'light'; onToggle: () => void }) {
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button type="button" className="icon-btn" onClick={onToggle} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  )
}

export function SectionTitle({ kicker, title, children }: { kicker?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      {kicker && <span className="eyebrow">{kicker}</span>}
      <h2>{title}</h2>
      {children}
    </div>
  )
}
