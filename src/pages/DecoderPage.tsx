import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icons'
import { ProductArt } from '../components/FamilyArt'
import { CONNECTION_CODES, GLOSSARY, ITEM_CODES, SIZE_CODES } from '../lib/legend'
import { decodePartNumber, dashLabel } from '../lib/decoder'
import { brandTitle, usePageMeta } from '../lib/meta'
import { displaySize } from '../lib/products'
import { useHydrated } from '../lib/hooks'
import { usePrefs } from '../lib/prefs'
import { formatPressure } from '../lib/units'
import { AddButton } from '../features/enquiry/AddToRequest'

const EXAMPLES = ['ADPT 9NF-16HPM', 'NUT-04-UNF', 'P.NIPP-6MP-L"', 'MALE INSERT-10-BSP', 'BEND-90-04', 'adpt9nf16hpm']

export default function DecoderPage() {
  const [params, setParams] = useSearchParams()
  const { unit } = usePrefs()
  // starts empty so the first render matches the pre-rendered page; the link's number is applied right after
  const hydrated = useHydrated()
  const linked = hydrated ? (params.get('q') ?? '') : ''
  // what was typed last. It stands while the address bar still shows the search it was typed against.
  const [typed, setTyped] = useState<{ applied: string; value: string } | null>(null)
  const value = typed && typed.applied === linked ? typed.value : linked
  const result = useMemo(() => decodePartNumber(value), [value])

  usePageMeta({ title: brandTitle('Part-number decoder'), description: 'Type an NRB part number and read each code: item, size, connection and thread. Then open the product or send it to NRB.' })

  const set = (v: string) => {
    setTyped({ applied: linked, value: v })
    const sp = new URLSearchParams(params)
    if (v.trim()) sp.set('q', v.trim())
    else sp.delete('q')
    setParams(sp, { replace: true, preventScrollReset: true })
  }

  return (
    <main id="main" tabIndex={-1} className="wrap page stack-l fade-in">
      <header className="stack" style={{ gap: 10, maxWidth: 720 }}>
        <span className="eyebrow">Tools</span>
        <h1>Decode a part number</h1>
        <p className="lede" style={{ fontSize: '1rem' }}>
          Type the number as it is written on the part, the drawing or the invoice. Spaces, dashes, case and quotes do not matter.
        </p>
      </header>

      <div className="two-col-decode">
        <section className="stack" style={{ gap: 14 }}>
          <div className="field">
            <label htmlFor="decoder-input" className="field-label">
              Part number
            </label>
            <input
              id="decoder-input"
              className="input mono"
              style={{ fontSize: '1.125rem', minHeight: 52 }}
              value={value}
              onChange={(e) => set(e.target.value)}
              placeholder="ADPT 9NF-16HPM"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-describedby="decoder-help"
            />
            <span id="decoder-help" className="small muted">
              A link to this view carries the number: the address bar can be shared as it is.
            </span>
          </div>
          <div className="chip-row" aria-label="Examples">
            {EXAMPLES.map((e) => (
              <button key={e} type="button" className="chip" onClick={() => set(e)}>
                <span className="pn">{e}</span>
              </button>
            ))}
          </div>

          <div className="card card-pad stack" style={{ gap: 14 }} aria-live="polite">
            {value.trim() === '' ? (
              <p className="muted">Start typing and each part of the number is explained here.</p>
            ) : (
              <>
                <div className="chip-row" aria-label="Segments of the part number">
                  {result.segments.map((s, i) => (
                    <span key={i} className="d-seg" data-kind={s.kind} title={`${s.label}: ${s.detail}`}>
                      {s.raw}
                    </span>
                  ))}
                </div>
                <div className="stack" style={{ gap: 6 }}>
                  {result.segments.map((s, i) => (
                    <div key={i} className="d-key">
                      <code>{s.raw}</code>
                      <span>
                        <b style={{ color: 'var(--fg)', fontWeight: 600 }}>{s.label}:</b> {s.detail}
                      </span>
                    </div>
                  ))}
                </div>
                {result.sentence && (
                  <p className="callout callout-ok">
                    <Icon name="check" size={18} />
                    <span>
                      Reads as: <b>{result.sentence}</b>
                    </span>
                  </p>
                )}
              </>
            )}
          </div>

          {value.trim() !== '' && <DecoderResult result={result} unit={unit} raw={value} />}

          <details className="card card-pad">
            <summary className="small" style={{ fontWeight: 600 }}>
              How NRB part numbers are built
            </summary>
            <div className="stack-l" style={{ marginTop: 14 }}>
              <div>
                <h3>Item codes</h3>
                <dl className="kv">
                  {ITEM_CODES.map((c) => (
                    <div key={c.code} style={{ display: 'contents' }}>
                      <dt>{c.code}</dt>
                      <dd style={{ fontFamily: 'var(--font)' }}>{c.what}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div>
                <h3>Size codes (sixteenths of an inch)</h3>
                <div className="tbl-wrap">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th scope="col">Code</th>
                        <th scope="col">Size</th>
                        <th scope="col">Millimetres</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(SIZE_CODES).map(([code, text]) => (
                        <tr key={code}>
                          <td>{code}</td>
                          <td>{text}</td>
                          <td>{Math.round((Number(code) / 16) * 254) / 10} mm</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div>
                <h3>Connection codes</h3>
                <dl className="kv">
                  {Object.entries(CONNECTION_CODES)
                    .filter(([k]) => k.length <= 3)
                    .map(([code, c]) => (
                      <div key={code} style={{ display: 'contents' }}>
                        <dt>{code}</dt>
                        <dd style={{ fontFamily: 'var(--font)' }}>{c.long}</dd>
                      </div>
                    ))}
                </dl>
              </div>
            </div>
          </details>
        </section>

        <aside className="card card-pad stack" style={{ gap: 8, alignSelf: 'start' }}>
          <h2 className="small" style={{ fontWeight: 600 }}>
            Glossary
          </h2>
          <dl className="kv">
            {GLOSSARY.map((g) => (
              <div key={g.term} style={{ display: 'contents' }}>
                <dt>{g.term}</dt>
                <dd style={{ fontFamily: 'var(--font)' }}>{g.meaning}</dd>
              </div>
            ))}
          </dl>
          <Link className="small" to="/reference/">
            Full reference: thread chart and dash sizes
          </Link>
        </aside>
      </div>
    </main>
  )
}

function DecoderResult({ result, unit, raw }: { result: ReturnType<typeof decodePartNumber>; unit: 'in' | 'mm'; raw: string }) {
  if (result.exact.length) {
    return (
      <section className="card card-pad stack" style={{ gap: 10 }}>
        <div className="toolbar">
          <h2>In the range</h2>
          <span className="badge badge-accent">Exact match</span>
        </div>
        {result.exact.map((p) => (
          <div key={p.id} className="pcard-row">
          <Link to={`/products/${p.id}/`} className="pcard" style={{ borderColor: 'var(--edge-strong)' }}>
            <span className="pcard-glyph" data-nss>
              <ProductArt product={p} />
            </span>
            <span className="pcard-body">
              <span className="pn">{p.partNumber}</span>
              <span className="fam">{p.family}</span>
              <span className="sz">{displaySize(p)}</span>
              <span className="facts">
                <span>
                  <b>{formatPressure(p, unit).primary}</b>
                </span>
              </span>
            </span>
          </Link>
          {p.hasModel && (
            <Link className="pcard-3d" to={`/3d/?p=${p.id}`} aria-label={`3D model of ${p.partNumber}`}>
              <Icon name="cube" size={20} />
              3D
            </Link>
          )}
          </div>
        ))}
        <p className="small muted">Open the product for its drawing, specification and enquiry buttons, or choose 3D for its model.</p>
      </section>
    )
  }
  if (!result.recognised) {
    return (
      <section className="card card-pad stack" style={{ gap: 10 }}>
        <h2>This is not written in NRB's coding system</h2>
        <p className="small muted" style={{ maxWidth: '60ch' }}>
          {result.item ? 'Part of the number uses a code this decoder does not know. It may come from another maker or from an older NRB list.' : 'The number does not start with one of the item codes (NUT, INSERT, FERRULE, STE, MALE INSERT, BEND, ADPT, MC, FC, P.NIPP).'}
        </p>
        <div className="btn-row">
          <Link className="btn btn-primary" to={`/configure/?custom=1&pn=${encodeURIComponent(raw.trim())}`}>
            Send it to NRB as a custom request
          </Link>
          <Link className="btn" to="/reference/">
            See the codes
          </Link>
        </div>
      </section>
    )
  }
  return (
    <section className="card card-pad stack" style={{ gap: 10 }}>
      <div className="toolbar">
        <h2>Not a standard combination</h2>
        <span className="badge">Not in range</span>
      </div>
      <p className="small muted" style={{ maxWidth: '60ch' }}>
        NRB's range has no part with exactly this number. {result.near.length ? 'These come closest, sharing its size or connection codes:' : 'No product shares its codes. NRB can tell you whether it can be made.'}
      </p>
      {result.near.length > 0 && (
        <ul className="part-links">
          {result.near.map((p) => (
            <li key={p.id} className="part-link">
              <Link to={`/products/${p.id}/`} className="part-link-main">
                <span className="stack" style={{ gap: 0 }}>
                  <span className="pn">{p.partNumber}</span>
                  <span className="small muted mono">{displaySize(p)}</span>
                </span>
              </Link>
              <AddButton product={p} />
            </li>
          ))}
        </ul>
      )}
      <div className="btn-row">
        <Link className="btn btn-primary" to={`/configure/?custom=1&pn=${encodeURIComponent(raw.trim())}`}>
          Ask NRB for this as a custom request
        </Link>
        <Link className="btn" to={`/catalogue/?q=${encodeURIComponent(raw.trim())}`}>
          Search the catalogue for it
        </Link>
      </div>
      {result.sizes.length > 0 && (
        <p className="small muted">
          Size {result.sizes.map((s) => dashLabel(s)).join(', ')} · {result.sizes.map((s) => SIZE_CODES[s]).join(', ')}
        </p>
      )}
    </section>
  )
}
