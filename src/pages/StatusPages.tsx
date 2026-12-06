import { Link } from 'react-router'
import { Icon } from '../components/Icons'
import { products } from '../lib/products'
import { brandTitle, usePageMeta } from '../lib/meta'

export function NotFoundPage() {
  usePageMeta({ title: brandTitle('Page not found'), description: 'This page does not exist. Search the catalogue or decode a part number to find the product.' })
  return (
    <main id="main" tabIndex={-1} className="wrap page">
      <div className="big-state stack">
        <span className="code" aria-hidden="true">
          404
        </span>
        <h1>We could not find that page</h1>
        <p className="muted" style={{ maxWidth: '46ch' }}>
          The link may be mistyped, or the product number may differ from the way it is written here. Search the catalogue, or decode the part number you have.
        </p>
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <Link to="/" className="btn btn-primary">
            Home
          </Link>
          <Link to="/catalogue/" className="btn">
            <Icon name="search" size={18} /> Catalogue
          </Link>
          <Link to="/decoder/" className="btn">
            Decode a part number
          </Link>
        </div>
      </div>
    </main>
  )
}

export function OfflinePage() {
  usePageMeta({ title: brandTitle('Offline'), description: 'You are offline. Pages already opened keep working.' })
  return (
    <main id="main" tabIndex={-1} className="wrap page">
      <div className="big-state stack">
        <span className="code" aria-hidden="true">
          —
        </span>
        <h1>You are offline</h1>
        <p className="muted" style={{ maxWidth: '46ch' }}>
          Pages and products you have already opened keep working without a connection. The 3D models need a connection the first time.
        </p>
        <p className="muted">The catalogue of {products.length} configurations is available.</p>
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <Link to="/catalogue/" className="btn btn-primary">
            Open the catalogue
          </Link>
          <button type="button" className="btn" onClick={() => window.location.reload()}>
            <Icon name="reset" size={18} /> Try again
          </button>
        </div>
      </div>
    </main>
  )
}
