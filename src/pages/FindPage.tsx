import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../components/Icons'
import { ProductList } from '../features/catalogue/ProductList'
import { brandTitle, usePageMeta } from '../lib/meta'
import { families, products } from '../lib/products'
import { usePrefs } from '../lib/prefs'
import { formatCatalogueLength } from '../lib/units'
import { parseInch as parseInchText } from '../lib/base'

type Key = 'F' | 'L' | 'OD' | 'ID'

const KEYS: { key: Key; label: string }[] = [
  { key: 'F', label: 'Hex across flats' },
  { key: 'L', label: 'Overall length' },
  { key: 'OD', label: 'Outside diameter' },
  { key: 'ID', label: 'Inside diameter' },
]

export default function FindPage() {
  const { unit, review } = usePrefs()
  const [key, setKey] = useState<Key>('F')
  const [family, setFamily] = useState('')
  const [value, setValue] = useState('')

  usePageMeta({ title: brandTitle('Find by dimension'), description: 'Start from a hex size, an overall length or a diameter and see which of the configurations match.' })

  // the values a dimension takes, taken from the products themselves
  const values = useMemo(() => {
    const set = new Map<string, number>()
    for (const p of products) {
      if (family && p.familySlug !== family) continue
      const text = p.dims[key]
      if (text) set.set(text, (set.get(text) ?? 0) + 1)
    }
    return [...set].sort((a, b) => (parseInchText(a[0]) ?? 0) - (parseInchText(b[0]) ?? 0))
  }, [key, family])

  const results = useMemo(
    () => products.filter((p) => (!family || p.familySlug === family) && (!value || p.dims[key] === value) && Boolean(p.dims[key])),
    [key, family, value],
  )

  const reset = () => {
    setFamily('')
    setValue('')
  }

  return (
    <main id="main" tabIndex={-1} className="wrap page stack-l fade-in">
      <header className="stack" style={{ gap: 10 }}>
        <span className="eyebrow">Tools</span>
        <h1>Find by dimension</h1>
        <p className="lede" style={{ fontSize: '1rem' }}>
          Know the hex you can get a wrench on, or the space the part has to fit? Start there. All {products.length} configurations have their dimensions on file.
        </p>
      </header>

      <form className="card card-pad field-grid cols-2" onSubmit={(e) => e.preventDefault()} aria-label="Find by dimension" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
        <div className="field">
          <label htmlFor="fd-key">Dimension</label>
          <select id="fd-key" className="select" value={key} onChange={(e) => { setKey(e.target.value as Key); setValue('') }}>
            {KEYS.map((k) => (
              <option key={k.key} value={k.key}>
                {k.label} ({k.key})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="fd-value">Value</label>
          <select id="fd-value" className="select mono" value={value} onChange={(e) => setValue(e.target.value)}>
            <option value="">Any value</option>
            {values.map(([text]) => (
              <option key={text} value={text}>
                {unit === 'in' ? `${text}  (${formatCatalogueLength(text, 'mm')})` : `${formatCatalogueLength(text, 'mm')}  (${text})`}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="fd-family">Family</label>
          <select id="fd-family" className="select" value={family} onChange={(e) => { setFamily(e.target.value); setValue('') }}>
            <option value="">All families</option>
            {families.map((f) => (
              <option key={f.slug} value={f.slug}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field" style={{ justifyContent: 'end' }}>
          <button type="button" className="btn" onClick={reset} disabled={!family && !value}>
            <Icon name="reset" size={16} /> Clear
          </button>
        </div>
      </form>

      <section className="stack" style={{ gap: 10 }}>
        <p className="result-line">
          {results.length} of {products.length} configurations
          {value ? (
            <>
              {' '}
              with {KEYS.find((k) => k.key === key)?.label.toLowerCase()} <b>{unit === 'in' ? value : formatCatalogueLength(value, 'mm')}</b>
            </>
          ) : family ? (
            <> in {families.find((f) => f.slug === family)?.name}</>
          ) : null}
        </p>
        {results.length ? (
          <ProductList items={results} review={review} unit={unit} maxHeight />
        ) : (
          <div className="empty">
            <Icon name="search" size={32} />
            <h2>No configuration has this {KEYS.find((k) => k.key === key)?.label.toLowerCase()}</h2>
            <p>Try the next size up or down, or ask NRB: special sizes may be possible.</p>
            <div className="btn-row" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-primary" onClick={reset}>
                Clear the choices
              </button>
              <Link className="btn" to={`/configure/?custom=1${family ? `&f=${family}` : ''}`}>
                Ask NRB for a special size
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  )
}
