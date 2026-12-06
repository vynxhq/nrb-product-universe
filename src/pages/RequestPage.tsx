import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import config from '../../site.config'
import { Icon } from '../components/Icons'
import { QrImage, Share } from '../components/Share'
import { copyText, useHydrated } from '../lib/hooks'
import { buildEnquiry, decodeLines, encodeLines, EMPTY_CONTACT, lineFromProduct, mailtoUrl, whatsappUrl, type ContactFields, type RequestLine } from '../lib/enquiry'
import { byId } from '../lib/products'
import { decodePartNumber } from '../lib/decoder'
import { useRequest } from '../lib/request'
import { track } from '../lib/track'
import { brandTitle, usePageMeta } from '../lib/meta'
import { downloadRequestPdf } from '../features/enquiry/pdf'
import type { Summary } from '../lib/types'

export default function RequestPage() {
  const [params, setParams] = useSearchParams()
  const store = useRequest()
  const { lines, update, remove, clear } = store
  const [contact, setContact] = useState<ContactFields>(EMPTY_CONTACT)
  const [copied, setCopied] = useState(false)
  const [quick, setQuick] = useState('')
  const [quickResult, setQuickResult] = useState<string | null>(null)
  const [pdfState, setPdfState] = useState<'idle' | 'working' | 'failed'>('idle')

  usePageMeta({ title: brandTitle('Request list'), description: 'Review the lines, add your details, and send the request to NRB by email or WhatsApp. Download it as a PDF or continue on your phone with a QR code.' })

  // The list lives on the device and the page is pre-rendered without it: the list is shown once the page has hydrated.
  const ready = useHydrated()
  // A shared link (?l=) or a product page's "ask NRB" link (?add=) changes the list right after hydration.
  useEffect(() => {
    if (!ready) return
    const imported = decodeLines(params.get('l'), byId)
    if (imported.length) {
      useRequest.getState().replace(imported)
      const sp = new URLSearchParams(params)
      sp.delete('l')
      setParams(sp, { replace: true })
    }
    const addId = params.get('add')
    if (addId) {
      const p = byId(addId)
      // written as a replacement so running twice gives the same list
      if (p) {
        const current = useRequest.getState().lines
        useRequest.getState().replace([...current, lineFromProduct(p)])
      }
      const sp = new URLSearchParams(params)
      sp.delete('add')
      setParams(sp, { replace: true })
    }
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps

  const shareUrl = useMemo(() => {
    if (!ready) return ''
    const base = import.meta.env.BASE_URL.replace(/\/$/, '')
    return `${window.location.origin}${base}/request/?l=${encodeLines(lines)}`
  }, [ready, lines])

  const source = ready ? `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/request/` : ''
  const links = [...new Set(lines.filter((l) => l.productId).map((l) => `${source.replace(/\/request\/$/, '')}/products/${l.productId}/`))]
  const enquiry = buildEnquiry(lines, contact, source, config.brand)
  const fullBody = links.length ? enquiry.body.replace('Source:', `Links:\n${links.slice(0, 12).join('\n')}\n\nSource:`) : enquiry.body

  const quickAdd = () => {
    const numbers = quick.split(/\r?\n|,|;/).map((s) => s.trim()).filter(Boolean)
    const missing: string[] = []
    let added = 0
    for (const n of numbers) {
      const hit = decodePartNumber(n).exact[0]
      if (hit) {
        useRequest.getState().add(lineFromProduct(hit))
        added++
      } else missing.push(n)
    }
    setQuickResult(`${added} added${missing.length ? `. Not recognised: ${missing.join(', ')}` : ''}`)
    setQuick('')
  }

  const makePdf = async () => {
    setPdfState('working')
    try {
      const qr = shareUrl ? await import('qrcode').then((m) => m.toDataURL(shareUrl, { margin: 1, width: 512, errorCorrectionLevel: 'M', color: { dark: '#151515', light: '#ffffff' } })) : null
      await downloadRequestPdf({ brand: config.brand, draftNotice: config.draftNotice ? 'Draft for NRB review. Not for publication.' : '', lines, contact, sourceUrl: source, qr })
      track('Request PDF')
      setPdfState('idle')
    } catch {
      setPdfState('failed')
    }
  }

  const body = (
    <main id="main" tabIndex={-1} className="wrap page stack-l fade-in">
      <header className="stack" style={{ gap: 10 }}>
        <span className="eyebrow">Enquire</span>
        <h1>Request list</h1>
        <p className="lede" style={{ fontSize: '1rem' }}>
          Nothing leaves this device until you press Email or WhatsApp. The message is written out below first, so you see exactly what NRB receives.
        </p>
      </header>

      {/* The result of a pasted list stays in view: as soon as one number is added the empty state with
          its box is replaced by the list, and the note about the numbers not recognised must not vanish with it. */}
      {ready && quickResult && (
        <p className="callout" role="status">
          <Icon name="info" size={18} />
          <span>{quickResult}</span>
        </p>
      )}

      {!ready ? (
        <p className="muted" aria-busy="true">
          Opening the request list…
        </p>
      ) : lines.length === 0 ? (
        <div className="empty">
          <Icon name="list" size={32} />
          <h2>The request list is empty</h2>
          <p>Add parts from any product page, configure one step by step, or paste a list of part numbers here.</p>
          <form
            className="stack"
            style={{ width: 'min(100%, 460px)' }}
            onSubmit={(e) => {
              e.preventDefault()
              quickAdd()
            }}
          >
            <label htmlFor="quick" className="field-label">
              Paste part numbers, one per line
            </label>
            <textarea id="quick" className="input mono" rows={4} value={quick} onChange={(e) => setQuick(e.target.value)} placeholder={'ADPT 4MP-6MPM\nNUT-04-UNF\nP.NIPP-6MP-L"'} />
            <div className="btn-row" style={{ justifyContent: 'center' }}>
              <button type="submit" className="btn btn-solid" disabled={!quick.trim()}>
                <Icon name="plus" size={18} /> Add these
              </button>
              <Link className="btn btn-primary" to="/catalogue/">
                Browse the catalogue
              </Link>
              <Link className="btn" to="/configure/">
                Configure
              </Link>
            </div>
          </form>
        </div>
      ) : (
        <div className="req-grid">
          <div className="stack-l">
            <section className="card card-pad stack" style={{ gap: 0 }} aria-label="Lines">
              {lines.map((l) => (
                <div key={l.key} className="line">
                  <div className="stack" style={{ gap: 1, minWidth: 0 }}>
                    <span className="title">
                      {l.partNumber}
                      {l.custom && (
                        <span className="badge" style={{ marginLeft: 8 }}>
                          custom
                        </span>
                      )}
                    </span>
                    <span className="sub">
                      {l.family} · {l.spec}
                    </span>
                  </div>
                  <button type="button" className="icon-btn" onClick={() => remove(l.key)} aria-label={`Remove ${l.partNumber} from the request`}>
                    <Icon name="trash" size={18} />
                  </button>
                  <div className="line-controls">
                    <label className="visually-hidden" htmlFor={`q-${l.key}`}>
                      Quantity of {l.partNumber}
                    </label>
                    <div className="qty">
                      <button type="button" onClick={() => update(l.key, { qty: Math.max(1, l.qty - 1) })} aria-label="One fewer">
                        <Icon name="minus" size={16} />
                      </button>
                      <input id={`q-${l.key}`} type="number" inputMode="numeric" min={1} max={99999} value={l.qty} onChange={(e) => update(l.key, { qty: Math.max(1, Math.min(99999, Math.round(Number(e.target.value)) || 1)) })} />
                      <button type="button" onClick={() => update(l.key, { qty: Math.min(99999, l.qty + 1) })} aria-label="One more">
                        <Icon name="plus" size={16} />
                      </button>
                    </div>
                    {l.productId ? (
                      <ProductMaterial line={l} />
                    ) : (
                      <span className="small muted">{l.material || 'material: any'}</span>
                    )}
                    {l.productId && <Link className="small" to={`/products/${l.productId}/`}>Open part</Link>}
                  </div>
                </div>
              ))}
              <div className="toolbar" style={{ paddingTop: 12 }}>
                <Link className="btn btn-sm" to="/catalogue/">
                  <Icon name="plus" size={16} /> Add more parts
                </Link>
                <Link className="btn btn-sm" to="/configure/">
                  Configure another
                </Link>
                <div className="grow" />
                <button type="button" className="btn btn-sm" onClick={clear}>
                  <Icon name="trash" size={16} /> Clear list
                </button>
              </div>
            </section>

            <form className="card card-pad stack" style={{ gap: 14 }} onSubmit={(e) => e.preventDefault()} aria-label="Your details">
              <div>
                <h2>Your details</h2>
                <p className="small muted">So NRB can answer without asking again.</p>
              </div>
              <div className="field-grid cols-2">
                <Field id="c-name" label="Name" value={contact.name} onChange={(v) => setContact({ ...contact, name: v })} autocomplete="name" />
                <Field id="c-company" label="Company" value={contact.company} onChange={(v) => setContact({ ...contact, company: v })} autocomplete="organization" />
                <Field id="c-country" label="Country" value={contact.country} onChange={(v) => setContact({ ...contact, country: v })} autocomplete="country-name" />
                <div className="field">
                  <label htmlFor="c-message">Message for NRB</label>
                  <textarea id="c-message" className="input" rows={3} value={contact.message} onChange={(e) => setContact({ ...contact, message: e.target.value })} placeholder="Delivery country, target date, application" />
                </div>
              </div>
            </form>
          </div>

          <aside className="stack">
            <section className="card card-pad stack" style={{ gap: 12 }} aria-label="Send">
              <div>
                <h2>Send to NRB</h2>
                <p className="small muted">
                  {lines.length} {lines.length === 1 ? 'line' : 'lines'}, {lines.reduce((n, l) => n + l.qty, 0)} pieces.
                </p>
              </div>
              <div className="btn-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <a className="btn btn-primary send-btn" onClick={() => track('Request sent by email', { lines: lines.length })} href={mailtoUrl(config.enquiry.email, enquiry.subject, fullBody)}>
                  <Icon name="mail" /> Send by email
                </a>
                {config.enquiry.whatsapp.enabled && (
                  <a className="btn btn-solid send-btn" onClick={() => track('Request sent by WhatsApp', { lines: lines.length })} href={whatsappUrl(config.enquiry.whatsapp.number, fullBody)} target="_blank" rel="noopener noreferrer">
                    <Icon name="whatsapp" /> Send by WhatsApp
                  </a>
                )}
              </div>
              <p className="small muted">
                Email opens your mail app with the request to {config.enquiry.email}.
                {config.enquiry.whatsapp.enabled ? ` WhatsApp opens a chat with ${config.enquiry.whatsapp.display}; press send there.` : ''}
              </p>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={async () => {
                    const ok = await copyText(`${enquiry.subject}\n\n${fullBody}`)
                    if (ok) {
                      setCopied(true)
                      window.setTimeout(() => setCopied(false), 2000)
                    }
                  }}
                >
                  <Icon name={copied ? 'check' : 'copy'} size={16} /> {copied ? 'Copied' : 'Copy the request'}
                </button>
                <button type="button" className="btn btn-sm" onClick={makePdf} disabled={pdfState === 'working'}>
                  <Icon name="download" size={16} /> {pdfState === 'working' ? 'Making the PDF…' : 'Download PDF'}
                </button>
              </div>
              {pdfState === 'failed' && <p className="small" role="alert" style={{ color: 'var(--bad)' }}>The PDF could not be made. Use Copy, or your browser's Print → Save as PDF.</p>}
            </section>

            <details className="card card-pad">
              <summary className="small" style={{ fontWeight: 600 }}>What NRB receives</summary>
              <pre className="summary" style={{ marginTop: 12 }}>{`${enquiry.subject}\n\n${fullBody}`}</pre>
            </details>

            {shareUrl && (
              <section className="card card-pad stack" style={{ gap: 10 }}>
                <div>
                  <h2>Continue on your phone</h2>
                  <p className="small muted">This link carries the whole list.</p>
                </div>
                <QrImage text={shareUrl} label="QR code that opens this request list" />
                <Share url={shareUrl} title="Share this request list" />
              </section>
            )}
          </aside>
        </div>
      )}
    </main>
  )
  return body
}

function Field({ id, label, value, onChange, autocomplete }: { id: string; label: string; value: string; onChange: (v: string) => void; autocomplete: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autocomplete} />
    </div>
  )
}

function ProductMaterial({ line }: { line: RequestLine }) {
  const p: Summary | undefined = line.productId ? byId(line.productId) : undefined
  const set = useRequest((s) => s.update)
  if (!p) return null
  return (
    <label className="small" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
      <span className="visually-hidden">Material for {line.partNumber}</span>
      <select className="select btn-sm" style={{ minHeight: 36, width: 'auto' }} value={line.material} onChange={(e) => set(line.key, { material: e.target.value })}>
        <option value="">Any material</option>
        {p.materials.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </label>
  )
}
