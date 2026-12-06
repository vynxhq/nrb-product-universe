import { useEffect, useState } from 'react'
import { Icon } from './Icons'
import { copyText } from '../lib/hooks'
import { Dialog } from './Dialog'

/** QR code drawn locally (nothing is sent to a QR service). */
export function QrImage({ text, label }: { text: string; label: string }) {
  const [svg, setSvg] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    import('qrcode')
      .then((mod) => mod.toString(text, { type: 'svg', margin: 1, width: 220, errorCorrectionLevel: 'M', color: { dark: '#151515', light: '#ffffff' } }))
      .then((out) => alive && setSvg(out))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [text])
  if (failed) return <p className="small">The QR code could not be drawn. Copy the link instead.</p>
  if (!svg) return <p className="small">Drawing the QR code…</p>
  return <div className="qr-box" dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label={label} />
}

/** Copy this page's link, or open a QR code to continue on a phone. */
export function Share({ url, title = 'Share' }: { url: string; title?: string }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  return (
    <>
      <button
        type="button"
        className="btn btn-sm"
        onClick={async () => {
          const ok = await copyText(url)
          if (ok) {
            setCopied(true)
            window.setTimeout(() => setCopied(false), 2000)
          }
        }}
      >
        <Icon name={copied ? 'check' : 'copy'} size={16} /> {copied ? 'Link copied' : 'Copy link'}
      </button>
      <button type="button" className="btn btn-sm" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon name="qr" size={16} /> QR code
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <QrImage text={url} label="QR code that opens this page" />
        <p className="small muted" style={{ textAlign: 'center' }}>
          Scan with the phone's camera to open this exact view there.
        </p>
      </Dialog>
    </>
  )
}
