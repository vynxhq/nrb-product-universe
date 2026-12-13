import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Icon } from '../components/Icons'
import { FamilyArt } from '../components/FamilyArt'
import { ProductList } from '../features/catalogue/ProductList'
import { copyFor } from '../content/families'
import { catalogueQuery, searchProducts, sortProducts, SORTS, type SortKey } from '../lib/filters'
import { inchTextOfDash, parseInch } from '../lib/base'
import { brandTitle, usePageMeta } from '../lib/meta'
import { THREAD_DESCRIPTIONS } from '../lib/legend'
import { byId, familyBySlug, outlineFromSummary, products } from '../lib/products'
import { useProduct } from '../lib/productData'
import { usePrefs } from '../lib/prefs'
import { PartDrawing } from '../features/product/PartDrawing'

function unique<T extends string | number>(values: (T | null | undefined)[]): T[] {
  return [...new Set(values.filter((v): v is T => v !== null && v !== undefined))]
}

export default function FamilyPage() {
  const { slug = '' } = useParams()
  const { unit, review } = usePrefs()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('size')
  const family = familyBySlug.get(slug)

  usePageMeta({
    title: brandTitle(family ? `${family.name}: ${family.count} configurations` : 'Family not found'),
    description: family ? `${family.name} from NRB Hydraulics: ${family.count} configurations with sizes, threads and pressure ratings, each with a drawing, a specification and a one-click enquiry.` : 'This family is not in the catalogue.',
  })

  const list = useMemo(() => products.filter((p) => p.familySlug === slug), [slug])
  // remembered: the list of this family is only sorted again when the search or the order changes
  const shown = useMemo(() => sortProducts(searchProducts(list, query), sort), [list, query, sort])
  if (!family) {
    return (
      <main id="main" tabIndex={-1} className="wrap page">
        <div className="big-state stack">
          <h1>This family is not in the catalogue</h1>
          <Link className="btn btn-primary" to="/">
            Back to the families
          </Link>
        </div>
      </main>
    )
  }

  const copy = copyFor(family)
  const sizes = unique(list.map((p) => p.dashSize)).sort((a, b) => Number(a) - Number(b))
  const endSizes = unique(list.flatMap((p) => (p.ends ? [p.ends.t1.sizeIn, p.ends.t2.sizeIn] : []))).sort((a, b) => Number(a) - Number(b))
  const pressures = unique(list.map((p) => p.psi)).sort((a, b) => Number(b) - Number(a))
  const materials = unique(list.flatMap((p) => p.materials))
  const threads = unique(list.flatMap((p) => p.threadKeys))
  const hexes = unique(list.map((p) => p.dims.F))
  const sample = list.find((p) => p.hasModel) ?? list[0]!

  return (
    <main id="main" tabIndex={-1} className="wrap page stack-l fade-in">
      <nav className="crumbs" aria-label="Breadcrumb" style={{ marginBottom: 0 }}>
        <Link to="/">Home</Link>
        <Icon name="chevron" size={14} />
        <Link to="/catalogue/">Catalogue</Link>
        <Icon name="chevron" size={14} />
        <span aria-current="page">{family.name}</span>
      </nav>

      <header className="toolbar" style={{ alignItems: 'start' }}>
        <div className="stack" style={{ gap: 10, flex: '1 1 320px' }}>
          <span className="kicker">Family · {family.count} configurations</span>
          <h1>{family.name}</h1>
          <p className="lede">{copy.summary}</p>
          <div className="btn-row">
            <Link className="btn btn-primary" to={`/configure/?f=${family.slug}`}>
              <Icon name="sliders" size={18} /> Configure a {family.name.toLowerCase()}
            </Link>
            <Link className="btn" to={catalogueQuery({ f: [family.slug] })}>
              Filter this family
            </Link>
            <Link className="btn" to={`/3d/?f=${family.slug}`}>
              <Icon name="cube" size={18} /> View in 3D
            </Link>
          </div>
        </div>
        <div className="family-hero-art" data-nss>
          {sample.hasModel && sample.thumb ? (
            <FamilyShowcase id={sample.id} />
          ) : sample.hasModel ? (
            <FamilySample id={sample.id} unit={unit} />
          ) : (
            <FamilyArt slug={family.slug} className="fam-art" title={`Schematic drawing of a ${family.name.toLowerCase()}`} />
          )}
        </div>
      </header>

      <section className="card card-pad stats-grid" aria-label="What this family covers">
        {/* a family sized by its thread (a pipe nipple) has no dash number: its sizes are written as they are */}
        <Stat
          k="Sizes"
          v={sizes.length ? sizes.map((s) => inchTextOfDash(s)).join(' · ') : endSizes.length ? endSizes.map((s) => `${inchTextOfDash(Math.round(Number(s) * 16))}`).join(' · ') : unique(list.map((p) => p.size)).sort((a, b) => (parseInch(a) ?? 0) - (parseInch(b) ?? 0)).join(' · ')}
        />
        <Stat k="Thread or type" v={threads.length ? threads.map((t) => THREAD_DESCRIPTIONS[t] ?? t).join(' · ') : family.description} />
        <Stat k="Working pressure" v={pressures.map((p) => `up to ${Number(p) / 1000}K psi`).join(' · ')} />
        <Stat k="Materials" v={materials.join(' · ')} />
        {hexes.length > 0 && <Stat k="Hex across flats" v={`${hexes.length} sizes`} />}
        <div>
          <span className="eyebrow">
            <Link to={`/3d/?f=${family.slug}`}>3D models</Link>
          </span>
          <p className="small" style={{ color: 'var(--text-2)', marginTop: 4, overflowWrap: 'anywhere' }}>
            <Link to={`/3d/?f=${family.slug}`}>
              {list.filter((p) => p.hasModel).length} of {list.length}
            </Link>
          </p>
        </div>
      </section>

      <section className="stack-l">
        <div className="stack" style={{ gap: 12 }}>
          <h2>What it does and how to choose it</h2>
          <ul className="prose">
            {copy.how.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <div className="tile-grid">
          <div className="card card-pad stack" style={{ gap: 6 }}>
            <h3>Applications</h3>
            <ul className="prose small">
              {copy.applications.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
          <div className="card card-pad stack" style={{ gap: 6 }}>
            <h3>Compatible media</h3>
            <p className="small muted">{copy.media}</p>
          </div>
        </div>
      </section>

      <section className="stack" style={{ gap: 12 }} id="products">
        <div className="toolbar">
          <div>
            <h2>All {family.count} configurations</h2>
            <p className="small muted">Search within the family, or open a part for its drawing and specification.</p>
          </div>
          <div className="grow" />
          <label className="sort-field">
            <span className="visually-hidden">Sort by</span>
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  Sort: {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="toolbar">
          <div className="search-box grow">
            <Icon name="search" size={20} />
            <input
              type="search"
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter this family: 6MP, unf, 3/4"
              aria-label={`Search within ${family.name}`}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
          </div>
        </div>
        {shown.length ? (
          <ProductList items={shown} review={review} unit={unit} showFamily={false} />
        ) : (
          <div className="empty">
            <Icon name="search" size={32} />
            <h2>Nothing in {family.name} matches</h2>
            <p>Try a size such as 6, or a code such as MPM. Or describe what you need and NRB will answer.</p>
            <div className="btn-row" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-primary" onClick={() => setQuery('')}>
                Show all {family.count}
              </button>
              <Link className="btn" to={`/configure/?custom=1&f=${family.slug}`}>
                Custom request
              </Link>
            </div>
          </div>
        )}
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2>Codes used in this family</h2>
        <div className="chip-row">
          {unique(list.flatMap((p) => p.endCodes)).map((c) => (
            <Link key={c} className="chip" to={`/reference/#glossary`}>
              {c}
            </Link>
          ))}
          {threads.map((t) => (
            <Link key={t} className="chip" to={catalogueQuery({ f: [family.slug], t: [t] })}>
              {t}
            </Link>
          ))}
          <Link className="chip" to="/decoder/">
            Decode a part number
          </Link>
        </div>
      </section>
    </main>
  )
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <span className="eyebrow">{k}</span>
      <p className="small" style={{ color: 'var(--text-2)', marginTop: 4, overflowWrap: 'anywhere' }}>
        {v}
      </p>
    </div>
  )
}

/** The family's sample part as a rendered picture, one press from its live model. */
function FamilyShowcase({ id }: { id: string }) {
  const summary = byId(id)
  if (!summary?.thumb) return null
  return (
    <div className="family-showcase">
      <Link className="family-showcase-art" to={`/3d/?p=${id}`} aria-label={`3D model of ${summary.partNumber}`}>
        <img src={`${import.meta.env.BASE_URL}${summary.thumb}`} alt={`3D model of ${summary.partNumber}`} width={320} height={320} loading="lazy" decoding="async" />
      </Link>
      <Link className="btn btn-primary btn-sm" to={`/3d/?p=${id}`}>
        <Icon name="cube" size={16} /> View in 3D
      </Link>
    </div>
  )
}

/** A true outline of one modelled part of the family, drawn beside the family introduction. */
function FamilySample({ id, unit }: { id: string; unit: 'in' | 'mm' }) {
  const summary = byId(id)
  const { product } = useProduct(id)
  if (!summary) return null
  const drawing = product ?? { outline: outlineFromSummary(summary), familySlug: summary.familySlug, dimensions: summary.dims, ends: summary.ends, partNumber: summary.partNumber }
  return (
    <div className="family-sample" aria-hidden="true">
      <PartDrawing product={drawing} unit={unit} detailed={false} />
    </div>
  )
}
