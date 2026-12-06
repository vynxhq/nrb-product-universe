import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../components/Icons'
import { dataProvenance, products } from '../lib/products'
import { loadAllProducts } from '../lib/productData'
import { brandTitle, usePageMeta } from '../lib/meta'
import type { Product } from '../lib/types'
import { usePrefs } from '../lib/prefs'
import { PartNumberText } from '../features/catalogue/ProductList'

const VIEWS = [
  { id: 'queries', label: 'Open queries for NRB' },
  { id: 'low', label: 'Low-confidence values' },
  { id: 'checks', label: 'Failed physical checks' },
  { id: 'sources', label: 'Dimension sources' },
  { id: 'all', label: 'Everything' },
] as const

type View = (typeof VIEWS)[number]['id']

export default function ReviewPage() {
  const { unit } = usePrefs()
  const [view, setView] = useState<View>('queries')
  const [all, setAll] = useState<Product[] | null>(null)
  const [query, setQuery] = useState('')

  usePageMeta({ title: brandTitle('Review mode'), description: 'For NRB validation: every open query, low-confidence value and failed check, with the source of every dimension.' })
  useEffect(() => {
    let alive = true
    loadAllProducts(products.map((p) => p.id))
      .then((list) => alive && setAll(list))
      .catch(() => alive && setAll([]))
    return () => {
      alive = false
    }
  }, [])

  const rows = useMemo(() => {
    if (!all) return []
    const q = query.trim().toLowerCase()
    return all.filter((p) => {
      if (q && !`${p.partNumber} ${p.family}`.toLowerCase().includes(q)) return false
      if (view === 'queries') return Boolean(p.review.queryForNrb)
      if (view === 'low') return p.review.lowConfidenceParameters.length > 0 || Object.values(p.geometry).some((g) => g.confidence === 'Low')
      if (view === 'checks') return Object.values(p.geometry).some((g) => g.checkFailed)
      if (view === 'sources') return true
      return true
    })
  }, [all, view, query])

  const count = (id: View) => {
    if (!all) return 0
    if (id === 'queries') return all.filter((p) => p.review.queryForNrb).length
    if (id === 'low') return all.filter((p) => p.review.lowConfidenceParameters.length > 0).length
    if (id === 'checks') return all.filter((p) => Object.values(p.geometry).some((g) => g.checkFailed)).length
    return all.length
  }

  const bySource = useMemo(() => {
    const map = new Map<string, Product[]>()
    for (const p of all ?? []) {
      const list = map.get(p.sources.dimensionSource) ?? []
      list.push(p)
      map.set(p.sources.dimensionSource, list)
    }
    return [...map]
  }, [all])

  return (
    <main id="main" tabIndex={-1} className="wrap page stack-l fade-in">
      <header className="stack" style={{ gap: 10 }}>
        <span className="eyebrow">Review mode · for NRB's validation</span>
        <h1>Where every value comes from</h1>
        <p className="lede" style={{ fontSize: '1rem' }}>
          The site shows all {products.length} configurations in full. This page is the audit trail behind them: open questions for NRB, values with low confidence, and the checks that failed.
        </p>
        <p className="small muted">
          Data generated from {dataProvenance.generatedFrom}. Status in the data file: {dataProvenance.status}
        </p>
      </header>

      <nav className="tabs" aria-label="Review views">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" aria-selected={view === v.id} onClick={() => setView(v.id)}>
            {v.label} ({count(v.id)})
          </button>
        ))}
      </nav>

      <div className="toolbar">
        <div className="search-box grow">
          <Icon name="search" size={20} />
          <input type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Part number or family" aria-label="Filter the review list" autoComplete="off" />
        </div>
        <span className="result-line">{all ? 'Loaded' : 'Loading all records…'}</span>
      </div>

      {view === 'sources' ? (
        <div className="stack">
          {bySource.map(([source, list]) => (
            <details key={source} className="card card-pad" open>
              <summary className="small" style={{ fontWeight: 600 }}>
                {source}: {list.length} products
              </summary>
              <div className="chip-row" style={{ marginTop: 10 }}>
                {list.map((p) => (
                  <Link key={p.id} className="chip" to={`/products/${p.id}/?review=1`}>
                    <span className="pn">{p.partNumber}</span>
                  </Link>
                ))}
              </div>
            </details>
          ))}
        </div>
      ) : all && rows.length === 0 ? (
        <div className="empty">
          <Icon name="check" size={32} />
          <h2>Nothing to show here</h2>
          <p>No product matches this view and filter.</p>
        </div>
      ) : (
        <div className="tbl-wrap" style={{ opacity: all ? 1 : 0.5 }} aria-busy={!all}>
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">Part number</th>
                <th scope="col">Family</th>
                <th scope="col">{view === 'queries' ? 'Query for NRB' : view === 'low' ? 'Low-confidence values' : view === 'checks' ? 'Failed check' : 'Open query'}</th>
                <th scope="col">Source of dimensions</th>
                <th scope="col">Parker reference</th>
                <th scope="col">Unit</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link to={`/products/${p.id}/?review=1`} className="pn">
                      <PartNumberText p={{ partNumber: p.partNumber, draft: p.partNumberIsDraft }} review />
                    </Link>
                  </td>
                  <td>{p.family}</td>
                  <td className="wrapcell" style={{ minWidth: 260 }}>
                    {view === 'queries' && (p.review.queryForNrb ?? '—')}
                    {view === 'low' &&
                      [...p.review.lowConfidenceParameters, ...Object.entries(p.geometry).filter(([, g]) => g.confidence === 'Low').map(([n]) => n)]
                        .filter((v, i, a) => a.indexOf(v) === i)
                        .map((n) => <span key={n} className="conf conf-Low" style={{ marginRight: 6 }}>{n}</span>)}
                    {view === 'checks' && Object.entries(p.geometry).filter(([, g]) => g.checkFailed).map(([n]) => <span key={n} className="conf conf-Low" style={{ marginRight: 6 }}>{n}</span>)}
                    {view === 'all' && (p.review.queryForNrb ?? '—')}
                  </td>
                  <td className="wrapcell">{p.sources.dimensionSource}</td>
                  <td className="mono">{p.sources.parkerReference ?? '—'}</td>
                  <td className="mono">{unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
