import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icons'
import { ProductList } from '../features/catalogue/ProductList'
import { usePrefs } from '../lib/prefs'
import { families, products } from '../lib/products'
import { CONNECTION_CODES, THREAD_DESCRIPTIONS } from '../lib/legend'
import type { Summary } from '../lib/types'
import {
  activeFilterCount,
  applyFilters,
  EMPTY_FILTERS,
  facetCounts,
  facetOptions,
  parseFilters,
  searchProducts,
  SORTS,
  sortProducts,
  toSearchParams,
  type FacetKey,
  type Filters,
  type SortKey,
} from '../lib/filters'
import { useHydrated } from '../lib/hooks'
import { brandTitle, usePageMeta } from '../lib/meta'

const FACETS: { key: Exclude<FacetKey, 'd' | 'g'>; label: string }[] = [
  { key: 'f', label: 'Family' },
  { key: 's', label: 'Size' },
  { key: 't', label: 'Thread' },
  { key: 'e', label: 'End connection' },
  { key: 'p', label: 'Pressure' },
  { key: 'm', label: 'Material' },
]

function optionLabel(facet: FacetKey, option: { value: string; label: string }): string {
  if (facet === 't') return THREAD_DESCRIPTIONS[option.value] ?? option.label
  if (facet === 'e') return `${option.label} · ${CONNECTION_CODES[option.value]?.short ?? ''}`
  if (facet === 'p') return `Up to ${option.label}`
  return option.label
}

const isSelected = (filters: Filters, facet: FacetKey, value: string): boolean =>
  filters[facet] === true ? value === '1' : Array.isArray(filters[facet]) ? (filters[facet] as (string | number)[]).some((v) => String(v) === value) : false

function Facet({ facet, label, filters, base, onToggle }: { facet: Exclude<FacetKey, 'd' | 'g'>; label: string; filters: Filters; base: Summary[]; onToggle: (facet: FacetKey, value: string) => void }) {
  const counts = useMemo(() => facetCounts(base, filters, facet), [base, filters, facet])
  const selectedCount = (filters[facet] as (string | number)[]).length
  return (
    <details className="facet" open>
      <summary>
        <span>{label}</span>
        <span className="n">{selectedCount ? `${selectedCount} selected` : ''}</span>
      </summary>
      <div className="facet-body">
        {facetOptions(facet).map((option) => {
          const selected = isSelected(filters, facet, option.value)
          const count = counts.get(option.value) ?? 0
          return (
            <label key={option.value} className="check" data-off={!selected && count === 0}>
              <input type="checkbox" checked={selected} disabled={!selected && count === 0} onChange={() => onToggle(facet, option.value)} />
              <span>{optionLabel(facet, option)}</span>
              <span className="n">{count}</span>
            </label>
          )
        })}
      </div>
    </details>
  )
}

function ActiveFilters({ filters, onRemove, onClear }: { filters: Filters; onRemove: (facet: FacetKey, value: string) => void; onClear: () => void }) {
  const items: { facet: FacetKey; value: string; label: string }[] = []
  for (const facet of FACETS) {
    for (const value of filters[facet.key] as (string | number)[]) {
      const option = facetOptions(facet.key).find((o) => o.value === String(value))
      if (option) items.push({ facet: facet.key, value: String(value), label: optionLabel(facet.key, option) })
    }
  }
  if (filters.d) items.push({ facet: 'd', value: '1', label: 'Dimensions published by NRB' })
  if (filters.g) items.push({ facet: 'g', value: '1', label: '3D model' })
  if (!items.length) return null
  return (
    <div className="active-filters" aria-label="Active filters">
      {items.map((item) => (
        <span key={`${item.facet}-${item.value}`} className="chip" aria-pressed="true">
          {item.label}
          <button type="button" onClick={() => onRemove(item.facet, item.value)} aria-label={`Remove filter ${item.label}`}>
            <Icon name="close" size={16} />
          </button>
        </span>
      ))}
      <button type="button" className="btn btn-sm" onClick={onClear}>
        Clear all
      </button>
    </div>
  )
}

export default function CataloguePage() {
  const [params, setParams] = useSearchParams()
  const { unit, review } = usePrefs()
  // the pre-rendered page is the unfiltered catalogue; a shared filter link is applied right after hydration
  const ready = useHydrated()
  const filters = useMemo(() => (ready ? parseFilters(params) : EMPTY_FILTERS), [ready, params])
  const query = ready ? (params.get('q') ?? '').trim() : ''
  const sort = (SORTS.some((s) => s.key === params.get('sort')) ? params.get('sort') : 'family') as SortKey
  const [sheet, setSheet] = useState(false)
  // what is typed in the box: until it differs from the applied search, the address bar is the source
  const [edit, setEdit] = useState<{ applied: string; typed: string } | null>(null)
  const search = edit && edit.applied === query ? edit.typed : query
  const setSearch = (typed: string) => setEdit({ applied: query, typed })

  usePageMeta({
    title: brandTitle('Catalogue'),
    description: `All ${products.length} configurations in NRB Hydraulics' range: adaptors, connectors, nuts, inserts, ferrules, tube ends, bends and pipe nipples, with sizes, threads, pressure ratings and materials.`,
  })

  const base = useMemo(() => searchProducts(products, query), [query])
  const filtered = useMemo(() => sortProducts(applyFilters(base, filters), sort), [base, filters, sort])
  const active = activeFilterCount(filters)

  const write = (next: Filters, nextQuery = query, nextSort = sort, replace = false) => {
    setParams(toSearchParams(next, nextQuery, nextSort, unit), { replace, preventScrollReset: true })
  }
  const toggle = (facet: FacetKey, value: string) => {
    let next: Filters
    if (facet === 'd' || facet === 'g') next = { ...filters, [facet]: !filters[facet] }
    else {
      const numeric = facet === 's' || facet === 'p'
      const list = (filters[facet] as (string | number)[]).map(String)
      const index = list.indexOf(value)
      if (index >= 0) list.splice(index, 1)
      else list.push(value)
      next = { ...filters, [facet]: numeric ? list.map(Number) : list } as Filters
    }
    write(next)
  }
  const clear = () => write(EMPTY_FILTERS, query, sort)

  const facets = (
    <>
      {FACETS.map((f) => (
        <Facet key={f.key} facet={f.key} label={f.label} filters={filters} base={base} onToggle={toggle} />
      ))}
      <div className="facet">
        <label className="check">
          <input type="checkbox" checked={filters.d} onChange={() => toggle('d', '1')} />
          <span>Dimensions published by NRB</span>
          <span className="n">{facetCounts(base, filters, 'd').get('1') ?? 0}</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={filters.g} onChange={() => toggle('g', '1')} />
          <span>Interactive 3D model</span>
          <span className="n">{facetCounts(base, filters, 'g').get('1') ?? 0}</span>
        </label>
      </div>
      <button type="button" className="btn btn-sm btn-block" onClick={clear} disabled={!active}>
        <Icon name="reset" size={16} /> Reset filters
      </button>
    </>
  )

  return (
    <main id="main" tabIndex={-1} className="wrap page stack-l fade-in catalogue-page">
      <header className="stack" style={{ gap: 10 }}>
        <span className="eyebrow">Explore</span>
        <h1>Catalogue</h1>
        <p className="lede" style={{ fontSize: '1rem' }}>
          {products.length} configurations in {families.length} families. Combine filters, or search by part number, size or thread.
        </p>
      </header>

      <div className="toolbar">
        <div className="search-box grow">
          <Icon name="search" size={20} />
          <form
            className="search-form"
            onSubmit={(e) => {
              e.preventDefault()
              write(filters, search, sort)
            }}
          >
            <input
              type="search"
              className="input"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                if (e.target.value.trim() === '' && query) write(filters, '', sort, true)
              }}
              onBlur={() => search.trim() !== query && write(filters, search, sort, true)}
              placeholder="Part number, size or family: adpt9nf16hpm"
              aria-label="Search the catalogue"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
            <button type="submit" className="btn btn-primary btn-sm search-go">
              Search
            </button>
          </form>
        </div>
        <label className="sort-field">
          <span className="visually-hidden">Sort by</span>
          <select className="select" value={sort} onChange={(e) => write(filters, query, e.target.value as SortKey, true)}>
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                Sort: {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ActiveFilters filters={filters} onRemove={toggle} onClear={clear} />

      <div className="two-col">
        <aside className="filters-panel" aria-label="Filters">
          <div className="card facets-card">{facets}</div>
        </aside>
        <section className="stack" aria-live="polite" style={{ minWidth: 0 }}>
          <div className="toolbar">
            <p className="result-line">
              Showing <b>{filtered.length}</b> of {products.length}
              {query ? (
                <>
                  {' '}
                  for “<span className="pn">{query}</span>”
                </>
              ) : null}
            </p>
            <div className="grow" />
            <button type="button" className="btn btn-sm sheet-open" onClick={() => setSheet(true)} aria-haspopup="dialog">
              <Icon name="sliders" size={16} /> Filters{active ? ` (${active})` : ''}
            </button>
            {review && (
              <Link className="btn btn-sm" to="/review/">
                Review overview
              </Link>
            )}
          </div>
          {filtered.length ? (
            <ProductList items={filtered} review={review} unit={unit} />
          ) : (
            <div className="empty">
              <Icon name="search" size={32} />
              <h2>No configuration matches</h2>
              <p>
                {query
                  ? 'Nothing in the range matches this search and these filters together. Clear a filter, try fewer words (a size or a code such as 6MPM), or send the number to NRB as a custom request.'
                  : 'These filters cancel each other out. Remove one or two, or send the combination to NRB as a custom request.'}
              </p>
              <div className="btn-row" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn btn-primary" onClick={clear}>
                  <Icon name="reset" size={18} /> Clear all filters
                </button>
                <Link className="btn" to={`/configure/?custom=1&f=${filters.f.join(',')}&q=${encodeURIComponent(query)}`}>
                  Send as custom request
                </Link>
                {query && (
                  <Link className="btn" to={`/decoder/?q=${encodeURIComponent(query)}`}>
                    Decode the part number
                  </Link>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <Dialog open={sheet} onClose={() => setSheet(false)} title="Filters" className="sheet">
        {facets}
        <button type="button" className="btn btn-primary btn-block" onClick={() => setSheet(false)}>
          Show {filtered.length} {filtered.length === 1 ? 'configuration' : 'configurations'}
        </button>
      </Dialog>
    </main>
  )
}
