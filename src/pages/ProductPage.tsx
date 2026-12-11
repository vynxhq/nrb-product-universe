import { memo, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import config from '../../site.config'
import { Icon } from '../components/Icons'
import { Share } from '../components/Share'
import { copyFor } from '../content/families'
import { brandTitle, usePageMeta } from '../lib/meta'
import { buildEnquiry, EMPTY_CONTACT, lineFromProduct, mailtoUrl, whatsappUrl, type RequestLine } from '../lib/enquiry'
import { useHydrated, usePageUrl } from '../lib/hooks'
import { compatibility, byId, dimIn, familyBySlug, outlineFromSummary, products, type Compatibility } from '../lib/products'
import { useProduct } from '../lib/productData'
import { track } from '../lib/track'
import { usePrefs } from '../lib/prefs'
import { useRequest } from '../lib/request'
import { formatCatalogueLength, formatPressure } from '../lib/units'
import type { Product, Summary, Unit } from '../lib/types'
import { PartNumberText } from '../features/catalogue/ProductList'
import { PartLinks, useAddLine } from '../features/enquiry/AddToRequest'
import { PartDrawing } from '../features/product/PartDrawing'
import { Datasheet } from '../features/product/Datasheet'
import { Stage } from '../features/product/Stage'

const LETTERS: { key: 'F' | 'L' | 'OD' | 'ID'; name: string; what: string }[] = [
  { key: 'F', name: 'Hex across flats', what: 'F' },
  { key: 'L', name: 'Overall length', what: 'L' },
  { key: 'OD', name: 'Outside diameter', what: 'OD' },
  { key: 'ID', name: 'Inside diameter', what: 'ID' },
]

function Missing({ id }: { id: string }) {
  usePageMeta({ title: brandTitle('Product not found'), description: 'This product is not in the catalogue.' })
  return (
    <main id="main" tabIndex={-1} className="wrap page">
      <div className="big-state stack">
        <span className="code" aria-hidden="true">
          ?
        </span>
        <h1>“{id}” is not a product in this catalogue</h1>
        <p className="muted" style={{ maxWidth: '46ch' }}>
          Part numbers are written here as NRB writes them. Check the spacing, or let the decoder read the number for you.
        </p>
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <Link className="btn btn-primary" to="/decoder/">
            Decode “{id}”
          </Link>
          <Link className="btn" to="/catalogue/">
            Catalogue
          </Link>
        </div>
      </div>
    </main>
  )
}

export default function ProductPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  // a 3D link (/products/<id>/?view=3d) opens the page with the model on; read once hydrated, like every address-bar state
  const in3D = useHydrated() && params.get('view') === '3d'
  const summary = byId(id)
  const { product, status } = useProduct(id.toLowerCase())
  const { unit, review } = usePrefs()
  const lines = useRequest((s) => s.lines)
  const remove = useRequest((s) => s.remove)
  const { flash, add } = useAddLine()
  const [material, setMaterial] = useState('')
  const [qty, setQty] = useState(1)
  const [lifeDrawing, setLifeDrawing] = useState(false)
  const [dimsOn, setDimsOn] = useState(true)

  // Worked out once per product, not on every render: the page renders several times while it hydrates
  // and while the full record arrives. They sit above the early return for an unknown product, as hooks must.
  const compat = useMemo(() => (summary ? compatibility(summary) : null), [summary])
  const siblings = useMemo(() => (summary ? products.filter((x) => x.familySlug === summary.familySlug && x.id !== summary.id) : []), [summary])
  // the outline from the light index, as one object per product, so the drawing is not drawn again without need
  const outlineDrawing = useMemo(
    () => (summary ? { outline: outlineFromSummary(summary), familySlug: summary.familySlug, dimensions: summary.dims, ends: summary.ends, partNumber: summary.partNumber } : null),
    [summary],
  )

  usePageMeta({
    title: brandTitle(summary ? `${summary.partNumber} · ${summary.family}` : 'Product not found'),
    description: summary
      ? `${summary.partNumber}: ${summary.family}${summary.ends ? `, ${summary.ends.t1.size}" ${summary.ends.t1.code} to ${summary.ends.t2.size}" ${summary.ends.t2.code}` : `, size ${summary.size}`}. Rated ${formatPressure(summary, 'in').primary}. Materials: ${summary.materials.join(', ')}.`
      : 'This product is not in the catalogue.',
  })

  if (!summary) {
    if (status === 'loading') return <main id="main" tabIndex={-1} className="wrap page" aria-busy="true" />
    return <Missing id={id} />
  }
  return (
    <ProductView
      summary={summary}
      product={(product as Product | null) ?? outlineDrawing!}
      full={product !== null}
      unit={unit}
      review={review}
      lines={lines}
      remove={remove}
      flash={flash}
      add={add}
      material={material}
      setMaterial={setMaterial}
      qty={qty}
      setQty={setQty}
      lifeDrawing={lifeDrawing}
      setLifeDrawing={setLifeDrawing}
      dimsOn={dimsOn}
      setDimsOn={setDimsOn}
      compat={compat!}
      siblings={siblings}
      in3D={in3D}
    />
  )
}

/** What the drawing needs: the outline with the product's dimensions and ends. */
type Drawing = Pick<Product, 'outline' | 'familySlug' | 'dimensions' | 'ends' | 'partNumber'>

interface ViewProps {
  summary: Summary
  /** The full record when it has arrived; until then only enough to draw the outline. */
  product: Product | Drawing
  /** True when `product` is the full record. */
  full: boolean
  unit: Unit
  review: boolean
  lines: RequestLine[]
  remove: (key: string) => void
  flash: string | null
  add: (p: Summary, material?: string, qty?: number) => void
  material: string
  setMaterial: (material: string) => void
  qty: number
  setQty: (qty: number | ((qty: number) => number)) => void
  lifeDrawing: boolean
  setLifeDrawing: (setter: (on: boolean) => boolean) => void
  dimsOn: boolean
  setDimsOn: (setter: (on: boolean) => boolean) => void
  compat: Compatibility
  siblings: Summary[]
  /** Open with the 3D model on. */
  in3D: boolean
}

/**
 * The page itself. After hydration a page renders a few more times for reasons that do not change what
 * is on it (the device's unit and theme applying, the viewport being measured). Nothing here depends on
 * those, so this view is skipped for them: on a phone that saves two full passes over the page.
 * The two parts that need the page's own address, which is unknown at build time, read it themselves.
 */
const ProductView = memo(function ProductView({ summary, product, full, unit, review, lines, remove, flash, add, material, setMaterial, qty, setQty, lifeDrawing, setLifeDrawing, dimsOn, setDimsOn, compat, siblings, in3D }: ViewProps) {
  const family = familyBySlug.get(summary.familySlug)
  // the 3D stage is told there is no model until the full record arrives
  const p = full ? (product as Product) : null
  const dims = (key: 'F' | 'L' | 'OD' | 'ID') => formatCatalogueLength(summary.dims[key], unit) ?? '—'
  const pressure = formatPressure(summary, unit)
  const inList = lines.filter((l) => l.productId === summary.id)
  const drawingProduct = useMemo(() => (full ? { ...(product as Product), dimensions: summary.dims } : (product as Drawing)), [product, full, summary.dims])

  return (
    <main id="main" tabIndex={-1} className="wrap page stack-l fade-in">
      <nav className="crumbs" aria-label="Breadcrumb" style={{ marginBottom: 0 }}>
        <Link to="/">Home</Link>
        <Icon name="chevron" size={14} />
        <Link to="/catalogue/">Catalogue</Link>
        <Icon name="chevron" size={14} />
        <Link to={`/families/${summary.familySlug}/`}>{summary.family}</Link>
        <Icon name="chevron" size={14} />
        <span aria-current="page">{summary.partNumber}</span>
      </nav>

      <header className="stack" style={{ gap: 8 }}>
        <div className="toolbar">
          <Link className="eyebrow" to={`/families/${summary.familySlug}/`} style={{ color: 'var(--accent-text)', textDecoration: 'none' }}>
            {summary.family}
          </Link>
          <span className="badge">{summary.hasModel ? '3D model' : 'Schematic drawing'}</span>
          {review && summary.draft && <span className="draft-mark">draft part number</span>}
        </div>
        <h1 className="mono" style={{ letterSpacing: '-0.02em', overflowWrap: 'anywhere' }}>
          <PartNumberText p={summary} review={review} />
        </h1>
        <p className="lede" style={{ fontSize: '1.0625rem' }}>
          <span className="mono">{summary.ends ? `${summary.ends.t1.size}" ${summary.ends.t1.code} × ${summary.ends.t2.size}" ${summary.ends.t2.code}` : summary.size}</span>
          {summary.threadOrType && (
            <>
              {' '}
              · <span className="mono">{summary.threadOrType}</span>
            </>
          )}
        </p>
      </header>

      <div className="product-grid">
        <div className="stack" style={{ gap: 16 }}>
          <Stage summary={summary} product={p} unit={unit} startIn3D={in3D} />

          <section className="card card-pad stack" style={{ gap: 10 }} aria-labelledby="drawing-h">
            <div className="toolbar">
              <h2 id="drawing-h" className="small" style={{ fontWeight: 600 }}>
                Dimensioned drawing
              </h2>
              <div className="grow" />
              <button type="button" className="btn btn-sm" aria-pressed={dimsOn} onClick={() => setDimsOn((v) => !v)} disabled={!summary.hasModel}>
                {dimsOn ? 'Dimensions on' : 'Dimensions off'}
              </button>
              <button type="button" className="btn btn-sm" aria-pressed={lifeDrawing} onClick={() => setLifeDrawing((v) => !v)} disabled={!summary.hasModel}>
                {lifeDrawing ? 'Fit to page' : 'Life size'}
              </button>
            </div>
            <p className="small muted" style={{ lineHeight: 1.45 }}>
              {summary.hasModel
                ? 'Drawn to the proportions of the part. L is the overall length, F the hex across flats.'
                : 'Schematic: it shows the form of the part, not its size. The dimensions are in the specification below.'}
            </p>
            <div className={lifeDrawing ? 'drawing-life' : 'drawing-fit'} style={summary.hasModel ? undefined : { maxWidth: 420, marginInline: 'auto' }}>
              <PartDrawing product={drawingProduct} unit={unit} detailed={dimsOn} lifeSize={lifeDrawing} />
            </div>
            {lifeDrawing && summary.hasModel && <p className="small muted">Shown at exact size on a screen with true units: {dimIn(summary, 'L')} inches across. Scroll sideways if it is wider than the screen.</p>}
          </section>
        </div>

        <div className="stack" style={{ gap: 16 }}>
          <section className="facts" aria-label="Key figures">
            <div>
              <span className="k">Working pressure</span>
              <span className="v big">{pressure.primary}</span>
              <span className="s">{pressure.secondary}</span>
            </div>
            <div>
              <span className="k">Hex F</span>
              <span className="v">{dims('F')}</span>
              <span className="s">{summary.dims.F ? (unit === 'in' ? formatCatalogueLength(summary.dims.F, 'mm') : summary.dims.F) : 'no value'}</span>
            </div>
            <div>
              <span className="k">Length L</span>
              <span className="v">{dims('L')}</span>
              <span className="s">{summary.dims.L ? (unit === 'in' ? formatCatalogueLength(summary.dims.L, 'mm') : summary.dims.L) : 'no value'}</span>
            </div>
            <div>
              <span className="k">Size</span>
              <span className="v" style={{ fontSize: '0.9375rem' }}>
                {summary.ends ? `${summary.ends.t1.size}" × ${summary.ends.t2.size}"` : summary.size}
              </span>
              <span className="s">{summary.ends ? `${summary.ends.t1.code} · ${summary.ends.t2.code}` : summary.threadOrType ?? ''}</span>
            </div>
          </section>

          <section className="add-panel" aria-label="Add to request">
            <div className="field-grid cols-2">
              <div className="field">
                <label htmlFor="p-material">Material</label>
                <select id="p-material" className="select" value={material} onChange={(e) => setMaterial(e.target.value)}>
                  <option value="">Any offered</option>
                  {summary.materials.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="p-qty">Quantity</label>
                <div className="qty">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="One fewer">
                    <Icon name="minus" size={16} />
                  </button>
                  <input id="p-qty" type="number" inputMode="numeric" min={1} max={99999} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(99999, Math.round(Number(e.target.value)) || 1)))} />
                  <button type="button" onClick={() => setQty((q) => Math.min(99999, q + 1))} aria-label="One more">
                    <Icon name="plus" size={16} />
                  </button>
                </div>
              </div>
            </div>
            <button type="button" className="btn btn-primary btn-block" onClick={() => add(summary, material, qty)}>
              <Icon name="plus" size={18} /> Add to request
            </button>
            {flash && (
              <span className="flash" role="status">
                <Icon name="check" size={16} /> {flash}
              </span>
            )}
            {inList.length > 0 && (
              <ul className="added-lines" aria-label="This part in the request list">
                {inList.map((l) => (
                  <li key={l.key}>
                    <span>
                      <span className="mono">{l.material || 'Any material'}</span>
                      <span className="muted"> × {l.qty}</span>
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Remove ${summary.partNumber}${l.material ? ` in ${l.material}` : ''} from the request list`}
                      onClick={() => remove(l.key)}
                    >
                      <Icon name="close" size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Link to="/request/" className="btn btn-block">
              {inList.length ? `Review and send (${inList.reduce((n, l) => n + l.qty, 0)})` : 'Review the request list'}
            </Link>
          </section>

          <AskNow summary={summary} material={material} qty={qty} />

          <SharePanel />

          {p && <Datasheet product={p} unit={unit} />}
        </div>
      </div>

      <section className="card card-pad stack-l" style={{ gap: 20 }} aria-labelledby="spec-h">
        <div className="toolbar">
          <h2 id="spec-h">Specification</h2>
          <div className="grow" />
          <Link className="btn btn-sm" to={`/configure/?f=${summary.familySlug}`}>
            <Icon name="sliders" size={16} /> Configure this family
          </Link>
        </div>
        <div className="spec-grid">
          <div className="spec-col">
            <h3 className="spec-sub">Details</h3>
            <dl className="spec">
            <div>
              <dt>Part number</dt>
              <dd>
                <PartNumberText p={summary} review={review} />
              </dd>
            </div>
            <div>
              <dt>Family</dt>
              <dd className="plain">
                <Link to={`/families/${summary.familySlug}/`}>{summary.family}</Link>
              </dd>
            </div>
            <div>
              <dt>Size</dt>
              <dd>{summary.ends ? `${summary.ends.t1.size}" × ${summary.ends.t2.size}"` : summary.size}</dd>
            </div>
            {summary.ends && (
              <>
                <div>
                  <dt>End 1</dt>
                  <dd>{`${summary.ends.t1.size}" ${summary.ends.t1.code}`}</dd>
                </div>
                <div>
                  <dt>End 2</dt>
                  <dd>{`${summary.ends.t2.size}" ${summary.ends.t2.code}`}</dd>
                </div>
              </>
            )}
            {summary.threadOrType && (
              <div>
                <dt>Thread / type</dt>
                <dd>{summary.threadOrType}</dd>
              </div>
            )}
            <div>
              <dt>Working pressure</dt>
              <dd>
                {formatPressure(summary, 'in').primary}
                <span className="alt">{formatPressure(summary, 'mm').primary}</span>
              </dd>
            </div>
            <div>
              <dt>Materials</dt>
              <dd>{summary.materials.join(', ')}</dd>
            </div>
            {LETTERS.filter((l) => summary.dims[l.key]).map((l) => (
              <div key={l.key}>
                <dt>
                  {l.what} · {l.name}
                </dt>
                <dd>
                  {dims(l.key)}
                  {summary.dims[l.key] && <span className="alt">{unit === 'in' ? formatCatalogueLength(summary.dims[l.key], 'mm') : summary.dims[l.key]}</span>}
                </dd>
              </div>
            ))}
            <div>
              <dt>Dimensions from</dt>
              <dd className="plain">{summary.source}</dd>
            </div>
            {p?.sources.parkerReference && (
              <div>
                <dt>Parker reference</dt>
                <dd>{p.sources.parkerReference}</dd>
              </div>
            )}
            </dl>
          </div>
          <div className="spec-col">
            <h3 className="spec-sub">Works with</h3>
            <div className="stack" style={{ gap: 18 }}>
            {compat.groups.map((g) => (
              <PartLinks key={g.title} group={g} unit={unit} review={review} />
            ))}
            {compat.gaps.map((g) => (
              <div key={g} className="callout">
                <Icon name="info" size={18} />
                <span>{g}</span>
              </div>
              ))}
            </div>
            <Link className="btn btn-block spec-cta" to={`/request/?add=${summary.id}`}>
              Ask NRB which parts fit this one
            </Link>
          </div>
        </div>
      </section>

      {p && p.geometry && Object.keys(p.geometry).length > 0 && (
        <details className="card card-pad">
          <summary className="small" style={{ cursor: 'pointer', fontWeight: 600 }}>
            All {Object.keys(p.geometry).length} model dimensions, with how each was derived
          </summary>
          <div className="tbl-wrap" style={{ marginTop: 14 }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Parameter</th>
                  <th scope="col">Inches</th>
                  <th scope="col">Millimetres</th>
                  <th scope="col">Method</th>
                  <th scope="col">Confidence</th>
                  <th scope="col">Basis</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(p.geometry).map(([name, g]) => (
                  <tr key={name}>
                    <td>
                      {name}
                      {g.checkFailed && (
                        <span className="badge" style={{ marginLeft: 8, color: 'var(--bad)' }}>
                          fails check
                        </span>
                      )}
                    </td>
                    <td>{g.text || g.inches}</td>
                    <td>{g.mm}</td>
                    <td>{g.method}</td>
                    <td>
                      <span className={`conf conf-${g.confidence}`}>{g.confidence}</span>
                    </td>
                    <td className="wrapcell">{g.basis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      {review && p && <ReviewPanel product={p} />}

      <section className="stack" style={{ gap: 10 }}>
        <h2>Other sizes in this family</h2>
        <div className="chip-row">
          {siblings.slice(0, 40).map((s) => (
            <Link key={s.id} className="chip" to={`/products/${s.id}/`}>
              <span className="pn">{s.partNumber}</span>
            </Link>
          ))}
        </div>
        {family && (
          <p className="small muted">
            <Link to={`/families/${family.slug}/`}>About {family.name}</Link> · {copyFor(family).summary}
          </p>
        )}
      </section>
    </main>
  )
})

/** One tap on Email or WhatsApp, for this part alone, with the part, the quantity and a link to this page. */
const AskNow = memo(function AskNow({ summary, material, qty }: { summary: Summary; material: string; qty: number }) {
  const url = usePageUrl()
  const quick = buildEnquiry([lineFromProduct(summary, material, qty)], EMPTY_CONTACT, url, config.brand)
  return (
    <section className="stack" style={{ gap: 8 }}>
      <h2 className="small" style={{ color: 'var(--text-2)', fontWeight: 600 }}>
        Or enquire about this part now
      </h2>
      <div className="btn-row">
        <a className="btn btn-solid" href={mailtoUrl(config.enquiry.email, quick.subject, quick.body)} onClick={() => track('Enquiry by email', { family: summary.family })}>
          <Icon name="mail" size={18} /> Email
        </a>
        {config.enquiry.whatsapp.enabled && (
          <a className="btn" href={whatsappUrl(config.enquiry.whatsapp.number, quick.body)} target="_blank" rel="noopener noreferrer" onClick={() => track('Enquiry by WhatsApp', { family: summary.family })}>
            <Icon name="whatsapp" size={18} /> WhatsApp
          </a>
        )}
      </div>
      <p className="small muted">Opens your mail app or WhatsApp with the part, quantity and a link to this page already written.</p>
    </section>
  )
})

/** Copy the page's link, or open a QR code to continue on a phone. */
function SharePanel() {
  const url = usePageUrl()
  return (
    <section className="stack" style={{ gap: 8 }}>
      <h2 className="small" style={{ color: 'var(--text-2)', fontWeight: 600 }}>
        Share
      </h2>
      <div className="btn-row">
        <Share url={url} title="Continue on your phone" />
      </div>
    </section>
  )
}

function ReviewPanel({ product }: { product: Product }) {
  const r = product.review
  return (
    <section className="card card-pad stack" aria-label="Review notes">
      <div className="toolbar">
        <h2>Review notes</h2>
        <span className="badge">Review mode</span>
      </div>
      <dl className="kv">
        <dt>Open query for NRB</dt>
        <dd style={{ fontFamily: 'var(--font)' }}>{r.queryForNrb ?? 'None'}</dd>
        <dt>Low-confidence parameters</dt>
        <dd style={{ fontFamily: 'var(--font)' }}>{r.lowConfidenceParameters.length ? r.lowConfidenceParameters.join(', ') : 'None'}</dd>
        <dt>Confirmed by NRB</dt>
        <dd>{r.specificationConfirmedByNrb ? 'Yes' : 'Not yet'}</dd>
        <dt>Component source</dt>
        <dd style={{ fontFamily: 'var(--font)' }}>{product.sources.componentSource ?? '—'}</dd>
        <dt>Note</dt>
        <dd style={{ fontFamily: 'var(--font)' }}>{product.sources.note ?? '—'}</dd>
      </dl>
      {product.sourceDrawing && (
        <details>
          <summary className="btn btn-sm">Open the generated four-view drawing</summary>
          <img src={`${import.meta.env.BASE_URL}${product.sourceDrawing}`} alt={`Generated drawing of ${product.partNumber}`} style={{ marginTop: 12, background: '#f8fafc', borderRadius: 8 }} loading="lazy" />
        </details>
      )}
    </section>
  )
}
