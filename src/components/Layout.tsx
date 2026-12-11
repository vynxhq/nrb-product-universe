import { NavLink, Link } from 'react-router'
import config from '../../site.config'
import { usePrefs } from '../lib/prefs'
import { useRequest } from '../lib/request'
import { ThemeToggle, Wordmark } from './Brand'
import { Icon } from './Icons'

const NAV = [
  { to: '/catalogue/', label: 'Catalogue', icon: 'list' as const, end: true },
  { to: '/3d/', label: '3D models', icon: 'cube' as const, end: true },
  {
    to: '/configure/',
    label: 'Configure',
    icon: 'sliders' as const,
    end: true,
  },
  {
    to: '/decoder/',
    label: 'Decode a part number',
    short: 'Decoder',
    icon: 'search' as const,
    end: true,
  },
  { to: '/reference/', label: 'Reference', icon: 'book' as const, end: true },
]

export function DraftNotice() {
  if (!config.draftNotice) return null
  return (
    <p className="draft" role="note">
      <b>Draft for NRB review.</b> Not for publication: figures and text are pending NRB's approval.
    </p>
  )
}

export function UnitToggle() {
  const { unit, setUnit } = usePrefs()
  return (
    <div className="unit-toggle" role="group" aria-label="Unit for dimensions">
      <button type="button" aria-pressed={unit === 'in'} onClick={() => setUnit('in')} title="Inches">
        in
      </button>
      <button type="button" aria-pressed={unit === 'mm'} onClick={() => setUnit('mm')} title="Millimetres">
        mm
      </button>
    </div>
  )
}

export function Header() {
  const { theme, toggleTheme, review, setReview } = usePrefs()
  const lines = useRequest(s => s.lines)
  const total = lines.reduce((n, l) => n + l.qty, 0)
  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <div className="header-row">
            <Wordmark />
            <div className="header-spacer" />
            <div className="header-actions">
              <UnitToggle />
              <ThemeToggle theme={theme} onToggle={toggleTheme} />
              <Link to="/request/" className="icon-btn cart-link" aria-label={`Request list, ${lines.length} lines`} title="Request list">
                <Icon name="list" />
                {lines.length > 0 && (
                  <span className="cart-count" aria-hidden="true">
                    {total > 99 ? '99+' : total}
                  </span>
                )}
              </Link>
            </div>
          </div>
          <nav className="site-nav" aria-label="Main">
            {NAV.map(n => (
              <NavLink key={n.to} to={n.to} end={n.end}>
                <Icon name={n.icon} size={16} />
                <span>{n.label}</span>
              </NavLink>
            ))}
            {review && (
              <Link to="/review/" className="review-pill">
                Review mode
              </Link>
            )}
            {!review && (
              // full size, at the end of the strip; on a phone the strip scrolls and would clip it,
              // so there the switch in the page footer is the way in
              <button type="button" className="icon-btn nav-review" onClick={() => setReview(true)} aria-label="Turn on review mode" title="Review mode: for NRB's validation">
                <Icon name="info" size={16} />
              </button>
            )}
          </nav>
        </div>
      </header>
      <nav className="tabbar" aria-label="Main">
        <NavLink to="/" end>
          <Icon name="cube" size={20} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/catalogue/" end>
          <Icon name="list" size={20} />
          <span>Catalogue</span>
        </NavLink>
        <NavLink to="/3d/" end>
          <Icon name="cube" size={20} />
          <span>3D</span>
        </NavLink>
        <NavLink to="/configure/" end>
          <Icon name="sliders" size={20} />
          <span>Configure</span>
        </NavLink>
        <NavLink to="/request/" end>
          <Icon name="list" size={20} />
          <span>Request{total > 0 ? ` (${total > 99 ? '99+' : total})` : ''}</span>
        </NavLink>
      </nav>
    </>
  )
}

export function Footer() {
  const { review, setReview } = usePrefs()
  return (
    <footer className="site-footer">
      <div className="wrap stack-l" style={{ gap: 24 }}>
        <div className="footer-grid">
          <div className="stack" style={{ gap: 10 }}>
            <Wordmark to="/" />
            <p style={{ maxWidth: '36ch' }}>Every configuration is shown in full: sizes, threads, pressure ratings and dimensions. NRB confirms dimensions with the quotation.</p>
          </div>
          <div>
            <h3>Explore</h3>
            <ul>
              <li>
                <Link to="/catalogue/">Catalogue</Link>
              </li>
              <li>
                <Link to="/3d/">3D models</Link>
              </li>
              <li>
                <Link to="/reference/">Reference tools</Link>
              </li>
              <li>
                <Link to="/find/">Find by dimension</Link>
              </li>
              <li>
                <Link to="/decoder/">Part-number decoder</Link>
              </li>
            </ul>
          </div>
          <div>
            <h3>Enquire</h3>
            <ul>
              <li>
                <Link to="/request/">Request list</Link>
              </li>
              <li>
                <Link to="/configure/">Configurator</Link>
              </li>
              {config.enquiry.whatsapp.enabled && <li>WhatsApp {config.enquiry.whatsapp.display}</li>}
              <li>
                <a href={`mailto:${config.enquiry.email}`}>{config.enquiry.email}</a>
              </li>
            </ul>
          </div>
          <div>
            <h3>This device</h3>
            <ul>
              <li>Units and theme are remembered on this device.</li>
              <li>Nothing is sent to a server until you press Email or WhatsApp.</li>
              <li>
                <button type="button" className="btn btn-sm" aria-pressed={review} onClick={() => setReview(!review)}>
                  {review ? 'Turn review mode off' : 'Review mode (NRB validation)'}
                </button>
              </li>
            </ul>
          </div>
        </div>
        <hr className="rule" />
        <p>{config.brand}. Dimensions in inches as NRB writes them; millimetres are converted. No prices are shown: every enquiry is a request for quotation.</p>
      </div>
    </footer>
  )
}
