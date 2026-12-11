import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icons'
import { FamilyArt } from '../components/FamilyArt'
import { useAddLine } from '../features/enquiry/AddToRequest'
import { Stage } from '../features/product/Stage'
import { choiceKind, choices, describe, facetLabel, match, valueLabel, whyNot } from '../lib/configurator'
import { useHydrated } from '../lib/hooks'
import { brandTitle, usePageMeta } from '../lib/meta'
import { families, familyBySlug, products } from '../lib/products'
import { useProduct } from '../lib/productData'
import { usePrefs } from '../lib/prefs'
import { useRequest } from '../lib/request'
import type { RequestLine } from '../lib/enquiry'
import { formatCatalogueLength, formatPressure } from '../lib/units'
import type { Summary } from '../lib/types'

interface State {
  f: string
  a: string
  b: string
  m: string
  q: number
  custom: boolean
  pn: string
}

const read = (params: URLSearchParams): State => ({
  f: params.get('f') ?? '',
  a: params.get('a') ?? '',
  b: params.get('b') ?? '',
  m: params.get('m') ?? '',
  q: Math.max(1, Math.min(99999, Number(params.get('q')) || 1)),
  custom: params.get('custom') === '1',
  pn: params.get('pn') ?? '',
})

function Step({ title, done, active, children }: { title: string; done: boolean; active: boolean; children: React.ReactNode }) {
  return (
    <section className="step" data-done={done} data-active={active}>
      <div>
        <h2>{title}</h2>
        <div className="step-body">{children}</div>
      </div>
    </section>
  )
}

export default function ConfiguratorPage() {
  const [params, setParams] = useSearchParams()
  const { unit } = usePrefs()
  const addLine = useAddLine()
  const [note, setNote] = useState('')
  // the pre-rendered page carries no configuration; the link's choices are applied right after it hydrates
  const ready = useHydrated()
  const s = useMemo(() => (ready ? read(params) : read(new URLSearchParams())), [ready, params])
  const family = familyBySlug.get(s.f)
  const kind = family ? choiceKind(family.slug) : 'ends'

  usePageMeta({ title: brandTitle('Configurator'), description: 'Choose family, ends, size and material step by step. Only combinations that exist in NRB\'s range are offered; anything else becomes a custom request.' })

  const upd = (patch: Partial<State>, replace = false) => {
    const next = { ...s, ...patch }
    const sp = new URLSearchParams()
    const put = (k: string, v: string | number | boolean) => {
      if (v === '' || v === false || v === undefined) return
      sp.set(k, String(v))
    }
    put('f', next.f)
    put('a', next.a)
    put('b', next.b)
    put('m', next.m)
    put('q', next.q !== 1 ? next.q : '')
    // the switch is written as 1, which is the only value read(page) recognises
    put('custom', next.custom ? '1' : '')
    put('pn', next.pn)
    setParams(sp, { replace, preventScrollReset: true })
  }

  const listA = family ? choices(family.slug, kind, 'a', s.b || null) : []
  const listB = family ? choices(family.slug, kind, 'b', s.a || null) : []
  const matched = family ? match(family.slug, kind, s.a || null, s.b || null) : []
  const materials = [...new Set(matched.flatMap((p) => p.materials))]
  const preview: Summary | undefined = matched[0] ?? (family ? products.find((p) => p.familySlug === family.slug && p.hasModel) ?? products.find((p) => p.familySlug === family.slug) : undefined)
  const previewData = useProduct(preview?.id ?? '')

  const toCustom = (patch: Partial<State> = {}) => upd({ custom: true, ...patch })

  const Option = ({ choice, onPick, onUnavailable }: { choice: (typeof listA)[number]; onPick: () => void; onUnavailable: () => void }) => (
    <button type="button" className="opt" data-empty={!choice.available} aria-pressed={false} onClick={choice.available ? onPick : onUnavailable}>
      <span>{choice.label}</span>
      <span className="n">{choice.available ? `${choice.count} ${choice.count === 1 ? 'configuration' : 'configurations'}` : 'not in range'}</span>
    </button>
  )

  return (
    <main id="main" tabIndex={-1} className="wrap page stack-l fade-in">
      <header className="stack" style={{ gap: 10 }}>
        <span className="eyebrow">Configure</span>
        <h1>Configurator</h1>
        <p className="lede" style={{ fontSize: '1rem' }}>
          Five steps. Each step offers only what NRB's range has, and tells you plainly when a combination is not in it.
        </p>
      </header>

      <div className="config-grid">
        <div className="stack">
          {/* the free form opens with or without a family: a link from the decoder or the catalogue carries no family */}
          {s.custom ? (
            <CustomRequest s={s} kind={kind} onBack={() => upd({ custom: false })} />
          ) : (
            <div className="steps">
              <Step title="What kind of part?" done={Boolean(family)} active={!s.f}>
                <div className="opt-grid">
                  {families.map((f) => (
                    <button
                      key={f.slug}
                      type="button"
                      className="opt"
                      aria-pressed={s.f === f.slug}
                      onClick={() =>
                        upd(s.f === f.slug ? { f: '' } : { f: f.slug, a: '', b: '', m: '' })
                      }
                    >
                      <span className="opt-art" data-nss>
                        <FamilyArt slug={f.slug} />
                      </span>
                      <span style={{ fontWeight: 600 }}>{f.name}</span>
                      <span className="n">{f.count}</span>
                    </button>
                  ))}
                </div>
              </Step>

              {family && (
                <>
                  <Step title={`${facetLabel(kind, 'a')}`} done={Boolean(s.a)} active={Boolean(s.f) && !s.a}>
                    <div className="opt-grid">
                      {listA.map((c) => (
                        <Option key={c.value} choice={c} onPick={() => upd({ a: s.a === c.value ? '' : c.value })} onUnavailable={() => toCustom({ a: c.value })} />
                      ))}
                    </div>
                    {s.b && listA.some((c) => !c.available) && <p className="small muted">Dashed choices do not exist with the {facetLabel(kind, 'b').toLowerCase()} already chosen. Pick one to send it as a custom request.</p>}
                  </Step>

                  <Step title={facetLabel(kind, 'b')} done={Boolean(s.b)} active={Boolean(s.a) && !s.b}>
                    {s.a ? (
                      <>
                        <div className="opt-grid">
                          {listB.map((c) => (
                            <Option key={c.value} choice={c} onPick={() => upd({ b: s.b === c.value ? '' : c.value, m: '' })} onUnavailable={() => toCustom({ b: c.value })} />
                          ))}
                        </div>
                        {listB.some((c) => !c.available) && <p className="small muted">Dashed choices are not made with the {facetLabel(kind, 'a').toLowerCase()} already chosen. Pick one to send it as a custom request.</p>}
                      </>
                    ) : (
                      <p className="small muted">Choose the {facetLabel(kind, 'a').toLowerCase()} first: the options here follow from it.</p>
                    )}
                  </Step>

                  <Step title="Material" done={Boolean(s.m)} active={Boolean(s.a && s.b) && !s.m}>
                    {matched.length ? (
                      <div className="chip-row" role="group" aria-label="Material">
                        {materials.map((m) => (
                          <button key={m} type="button" className="chip" aria-pressed={s.m === m} onClick={() => upd({ m: s.m === m ? '' : m })}>
                            {m}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="small muted">Complete size and thread first.</p>
                    )}
                  </Step>

                  <Step title="Quantity" done={matched.length > 0} active={Boolean(s.a && s.b)}>
                    <div className="field-grid cols-2">
                      <div className="field">
                        <label htmlFor="c-qty">Quantity</label>
                        <div className="qty">
                          <button type="button" onClick={() => upd({ q: Math.max(1, s.q - 1) })} aria-label="One fewer">
                            <Icon name="minus" size={16} />
                          </button>
                          <input id="c-qty" type="number" inputMode="numeric" min={1} max={99999} value={s.q} onChange={(e) => upd({ q: Math.max(1, Math.min(99999, Math.round(Number(e.target.value)) || 1)) }, true)} />
                          <button type="button" onClick={() => upd({ q: Math.min(99999, s.q + 1) })} aria-label="One more">
                            <Icon name="plus" size={16} />
                          </button>
                        </div>
                      </div>
                      <div className="field">
                        <label htmlFor="c-note">{family.slug === 'pipe-nipple' ? 'Length (you specify it)' : 'Note for NRB (optional)'}</label>
                        <input id="c-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={family.slug === 'pipe-nipple' ? 'e.g. 6 inches' : 'e.g. quantity per delivery'} />
                      </div>
                    </div>
                  </Step>
                </>
              )}
            </div>
          )}

          {family && !s.custom && (
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => upd({ f: '', a: '', b: '', m: '', q: 1 })} disabled={!s.f}>
                <Icon name="reset" size={16} /> Start over
              </button>
              <button type="button" className="btn" onClick={() => toCustom()}>
                Something else: custom request
              </button>
            </div>
          )}
        </div>

        <aside className="stack config-aside">
          {preview && (
            <Stage summary={preview} product={previewData.product} unit={unit} compact />
          )}
          {preview?.hasModel && (
            <Link className="link-3d" to={`/3d/?p=${preview.id}`}>
              <Icon name="cube" size={16} /> View this part in 3D
            </Link>
          )}
          {!family && <p className="small muted">The part appears here as you choose.</p>}
          {family && matched.length > 0 && (
            <section className="card card-pad stack" style={{ gap: 10 }} aria-live="polite">
              <div className="callout callout-ok">
                <Icon name="check" size={18} />
                <span>
                  <b>In NRB's range.</b> {describe(kind, family, s.a, s.b)}
                </span>
              </div>
              {matched.map((p) => (
                <div key={p.id} className="line" style={{ borderTop: 0, paddingTop: 0 }}>
                  <div className="stack" style={{ gap: 2 }}>
                    <Link to={`/products/${p.id}/`} className="pn" style={{ fontSize: '1.0625rem' }}>
                      {p.partNumber}
                    </Link>
                    <span className="small muted mono">
                      {formatPressure(p, unit).primary} · F {formatCatalogueLength(p.dims.F, unit) ?? '—'} · L {formatCatalogueLength(p.dims.L, unit) ?? '—'}
                    </span>
                  </div>
                  <Link className="btn btn-sm" to={`/products/${p.id}/`}>
                    Details
                  </Link>
                  <div className="line-controls">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => addLine.add(p, s.m, s.q)}>
                      <Icon name="plus" size={16} /> Add to request
                    </button>
                    {s.m && <span className="small muted">{s.m}</span>}
                    <span className="small muted">qty {s.q}</span>
                  </div>
                </div>
              ))}
              {addLine.flash && (
                <span className="flash" role="status">
                  <Icon name="check" size={16} /> {addLine.flash}
                </span>
              )}
              <Link className="btn btn-block" to="/request/">
                Review the request list
              </Link>
            </section>
          )}
          {family && matched.length === 0 && s.a && s.b && (
            <section className="card card-pad stack" style={{ gap: 10 }}>
              <div className="callout callout-bad">
                <Icon name="warn" size={18} />
                <span>
                  <b>Not in NRB's standard range.</b> {describe(kind, family, s.a, s.b)}
                </span>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => toCustom()}>
                Send it as a custom request
              </button>
            </section>
          )}
          {family && matched.length > 0 && s.m && !matched.some((p) => p.materials.includes(s.m)) && (
            <div className="callout">
              <Icon name="info" size={18} />
              <span>{s.m} is not listed for this configuration. Ask for it in a custom request.</span>
            </div>
          )}
          {family && !s.custom && (
            <p className="small muted">
              {s.a && s.b ? '' : `${matched.length} ${matched.length === 1 ? 'configuration' : 'configurations'} to choose from. `}
              <Link to={`/families/${family.slug}/`}>About {family.name}</Link>
            </p>
          )}
        </aside>
      </div>
    </main>
  )
}

/** The free form: any end with any end. The choices made before are carried in. */
function CustomRequest({ s, kind, onBack }: { s: State; kind: ReturnType<typeof choiceKind>; onBack: () => void }) {
  const add = useRequest((st) => st.add)
  const [done, setDone] = useState<RequestLine | null>(null)
  const [note, setNote] = useState('')
  const family = familyBySlug.get(s.f) ?? families[0]!
  const kindOf = choiceKind(family.slug)
  const a = s.f ? s.a : ''
  const b = s.f ? s.b : ''
  const listA = choices(family.slug, kindOf, 'a', null)
  const allMaterials = [...new Set(products.flatMap((p) => p.materials))]
  const [c, setC] = useState({ a: a || listA[0]?.value || '', b: b || '', m: '', q: s.q })
  const [fam, setFam] = useState(family.slug)
  const activeKind = choiceKind(fam)
  const optsA = choices(fam, activeKind, 'a', null)
  const optsB = choices(fam, activeKind, 'b', null)
  const famRef = familyBySlug.get(fam)!

  const spec = [c.a && valueLabel(activeKind, 'a', c.a), c.b && valueLabel(activeKind, 'b', c.b)].filter(Boolean).map((x) => x.replace(/\s+\(−\d+\)/, '').replace(/\s+/g, ' ')).join(' × ')
  const submit = () => {
    const line: RequestLine = { key: `custom-${Date.now()}`, productId: null, partNumber: s.pn || 'Custom request', family: famRef.name, spec: [spec, note.trim() ? `note: ${note.trim()}` : ''].filter(Boolean).join(' — '), material: c.m, qty: c.q, custom: true }
    add(line)
    setDone(line)
  }

  return (
    <section className="card card-pad stack" style={{ gap: 14 }}>
      <div className="toolbar">
        <div>
          <span className="eyebrow">Custom request</span>
          <h2>Tell NRB what you need</h2>
        </div>
        <div className="grow" />
        <button type="button" className="btn btn-sm" onClick={onBack}>
          Back to the steps
        </button>
      </div>
      <p className="small muted">
        {s.a && s.b ? `Carried over from your choices: ${describe(kind, familyBySlug.get(s.f) ?? family, s.a, s.b)}.` : 'Describe the part in your own terms. NRB answers whether it can be made and at what price.'}
        {s.pn && ` Part number you entered: ${s.pn}.`}
      </p>
      <div className="field-grid cols-2">
        <div className="field">
          <label htmlFor="x-family">Family</label>
          <select id="x-family" className="select" value={fam} onChange={(e) => setFam(e.target.value)}>
            {families.map((f) => (
              <option key={f.slug} value={f.slug}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="x-a">{facetLabel(activeKind, 'a')}</label>
          <select id="x-a" className="select" value={c.a} onChange={(e) => setC({ ...c, a: e.target.value })}>
            {optsA.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label.replace(/\s+\(−\d+\)/, '')}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="x-b">{facetLabel(activeKind, 'b')}</label>
          <select id="x-b" className="select" value={c.b} onChange={(e) => setC({ ...c, b: e.target.value })}>
            <option value="">Not sure</option>
            {optsB.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label.replace(/\s+\(−\d+\)/, '')}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="x-m">Material</label>
          <select id="x-m" className="select" value={c.m} onChange={(e) => setC({ ...c, m: e.target.value })}>
            <option value="">Any offered</option>
            {allMaterials.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="x-q">Quantity</label>
          <input id="x-q" className="input mono" type="number" inputMode="numeric" min={1} max={99999} value={c.q} onChange={(e) => setC({ ...c, q: Math.max(1, Math.min(99999, Math.round(Number(e.target.value)) || 1)) })} />
        </div>
        <div className="field">
          <label htmlFor="x-note">Note for NRB</label>
          <input id="x-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Length, pressure, application" />
        </div>
      </div>
      {done ? (
        <div className="stack" style={{ gap: 10 }}>
          <p className="callout callout-ok" role="status">
            <Icon name="check" size={18} />
            <span>
              <b>Added to the request list.</b> {done.spec}
            </span>
          </p>
          <div className="btn-row">
            <Link className="btn btn-primary" to="/request/">
              Review and send
            </Link>
            <button type="button" className="btn" onClick={() => setDone(null)}>
              Add another line
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-primary" onClick={submit}>
          <Icon name="plus" size={18} /> Add this custom line to the request
        </button>
      )}
      <p className="small muted">Custom lines are marked as such in the enquiry, so NRB sees which items are not from the standard range.</p>
      {s.a && s.b && <p className="small muted">{whyNot(kind, familyBySlug.get(s.f) ?? family, s.b, 'b', s.a)}</p>}
    </section>
  )
}
