import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../components/Icons'
import { ProductList } from '../features/catalogue/ProductList'
import { catalogueQuery } from '../lib/filters'
import { CONNECTION_CODES, GLOSSARY, ITEM_CODES, SERIES_CODES, SIZE_CODES, THREAD_DESCRIPTIONS } from '../lib/legend'
import { brandTitle, usePageMeta } from '../lib/meta'
import { products } from '../lib/products'
import { usePrefs } from '../lib/prefs'
import { formatCatalogueLength, otherUnitLength } from '../lib/units'

const TOOLS = [
  { id: 'threads', label: 'Thread chart' },
  { id: 'dash', label: 'Dash sizes' },
  { id: 'codes', label: 'Size codes' },
  { id: 'glossary', label: 'Glossary' },
]

interface ThreadRow {
  designation: string
  tpi: string
  series: string
  count: number
  keys: string[]
}

function threadRows(): ThreadRow[] {
  const map = new Map<string, { count: number; keys: Set<string> }>()
  for (const p of products) {
    if (!p.threadOrType) continue
    const row = map.get(p.threadOrType) ?? { count: 0, keys: new Set<string>() }
    row.count++
    for (const k of p.threadKeys) row.keys.add(k)
    map.set(p.threadOrType, row)
  }
  return [...map]
    .map(([designation, v]) => {
      const m = /^(.+?)"-(\d+)\s+(.+)$/.exec(designation)
      return { designation, tpi: m?.[2] ?? '', series: m?.[3] ?? '', count: v.count, keys: [...v.keys] }
    })
    .sort((a, b) => a.series.localeCompare(b.series) || a.designation.localeCompare(b.designation, 'en', { numeric: true }))
}

export default function ReferencePage() {
  const { unit, review } = usePrefs()
  const [tool, setTool] = useState('threads')
  usePageMeta({ title: brandTitle('Reference: thread chart, dash sizes, glossary'), description: 'The thread series used across the range, the dash-size guide in inches and millimetres, NRB size codes and a glossary of every code in a part number.' })
  const threads = useMemo(() => threadRows(), [])

  return (
    <main id="main" tabIndex={-1} className="wrap page stack-l fade-in">
      <header className="stack" style={{ gap: 10 }}>
        <span className="eyebrow">Reference</span>
        <h1>Threads, sizes and codes</h1>
        <p className="lede" style={{ fontSize: '1rem' }}>
          What each thread and code on this site means. Every row links to the products that use it.
        </p>
      </header>

      <nav className="tabs" aria-label="Reference tools">
        {TOOLS.map((t) => (
          <a key={t.id} href={`#${t.id}`} aria-current={tool === t.id ? 'true' : undefined} onClick={() => setTool(t.id)}>
            {t.label}
          </a>
        ))}
      </nav>

      <section id="threads" className="stack" style={{ gap: 10 }}>
        <div>
          <h2>Thread chart</h2>
          <p className="small muted">Every thread named in NRB's range, with the number of configurations that use it.</p>
        </div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">Thread</th>
                <th scope="col">Threads per inch</th>
                <th scope="col">Series</th>
                <th scope="col">Meaning</th>
                <th scope="col">Configurations</th>
              </tr>
            </thead>
            <tbody>
              {/* a key that is neither a thread nor a series (a ferrule type) has no line in a thread chart */}
              {threads
                .filter((t) => t.tpi || t.series)
                .map((t) => (
                <tr key={t.designation}>
                  <td className="mono">{t.designation}</td>
                  <td className="num">{t.tpi}</td>
                  <td>{t.series}</td>
                  <td className="wrapcell">{t.keys.map((k) => THREAD_DESCRIPTIONS[k] ?? SERIES_CODES[k]?.long ?? '').filter(Boolean).join('; ') || '—'}</td>
                  <td>
                    <Link to={catalogueQuery({ t: t.keys.length ? t.keys : [] }, { q: t.designation.replace(/"/g, '') })}>{t.count}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="dash" className="stack" style={{ gap: 10 }}>
        <div>
          <h2>Dash sizes</h2>
          <p className="small muted">The dash number is the tube size in sixteenths of an inch.</p>
        </div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">Dash</th>
                <th scope="col">Inches</th>
                <th scope="col">Millimetres</th>
                <th scope="col">Configurations</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(SIZE_CODES).map(([code, text]) => {
                const n = Number(code)
                const count = products.filter((p) => p.sizeKeys.includes(n)).length
                return (
                  <tr key={code}>
                    <td className="mono">−{code.padStart(2, '0')}</td>
                    <td>{unit === 'in' ? text : otherUnitLength(text, 'mm')}</td>
                    <td>{unit === 'in' ? formatCatalogueLength(text, 'mm') : text}</td>
                    <td>{count ? <Link to={catalogueQuery({ s: [n] })}>{count}</Link> : 'none'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section id="codes" className="stack" style={{ gap: 10 }}>
        <div>
          <h2>Size codes and item codes</h2>
          <p className="small muted">The number before a connection code in a part number: 4MP is a 1/4" MP end, 16HPM a 1" HP male end.</p>
        </div>
        <div className="two-col-spec">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Item code</th>
                  <th scope="col">What it is</th>
                </tr>
              </thead>
              <tbody>
                {ITEM_CODES.map((c) => (
                  <tr key={c.code}>
                    <td className="mono">{c.code}</td>
                    <td className="wrapcell">
                      <Link to={`/families/${c.familySlug}/`}>{c.name}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Connection</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(CONNECTION_CODES)
                  .filter(([k]) => k.length <= 3)
                  .map(([code, c]) => (
                    <tr key={code}>
                      <td className="mono">{code}</td>
                      <td className="wrapcell">{c.long}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="glossary" className="stack" style={{ gap: 10 }}>
        <div>
          <h2>Glossary</h2>
        </div>
        <dl className="kv card card-pad">
          {GLOSSARY.map((g) => (
            <div key={g.term} style={{ display: 'contents' }}>
              <dt>{g.term}</dt>
              <dd style={{ fontFamily: 'var(--font)' }}>{g.meaning}</dd>
            </div>
          ))}
        </dl>
        <p className="small muted">
          <Icon name="search" size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> Looking for a part instead? <Link to="/decoder/">Decode its part number</Link> or <Link to="/find/">find it by a dimension</Link>.
        </p>
      </section>

      <section className="card card-pad stack" style={{ gap: 10 }}>
        <h2>Everything in one list</h2>
        <p className="small muted">The whole range in {unit === 'in' ? 'inches' : 'millimetres'}. Dimensions show the second unit in the header of each column.</p>
        <ProductList items={products} review={review} unit={unit} showFamily maxHeight />
      </section>
    </main>
  )
}
