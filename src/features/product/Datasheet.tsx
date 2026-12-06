import { memo, useState } from 'react'
import { Icon } from '../../components/Icons'
import { usePageUrl } from '../../lib/hooks'
import { track } from '../../lib/track'
import type { Product, Unit } from '../../lib/types'
import { downloadDatasheetPdf } from './makeDatasheet'

/** Saves the product's one-page datasheet. The PDF code is loaded only when the button is pressed. */
export const Datasheet = memo(function Datasheet({ product, unit }: { product: Product; unit: Unit }) {
  const url = usePageUrl()
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle')

  const make = async () => {
    setState('working')
    try {
      await downloadDatasheetPdf({ product, unit, url })
      track('Datasheet PDF', { family: product.family })
      setState('idle')
    } catch {
      setState('failed')
    }
  }

  return (
    <section className="stack" style={{ gap: 8 }} aria-labelledby="datasheet-h">
      <h2 id="datasheet-h" className="small" style={{ color: 'var(--text-2)', fontWeight: 600 }}>
        Datasheet
      </h2>
      <div>
        <button type="button" className="btn" onClick={make} disabled={state === 'working'}>
          <Icon name="download" size={18} /> {state === 'working' ? 'Making the PDF…' : 'Download datasheet (PDF)'}
        </button>
      </div>
      <p className="small muted">One A4 page: the drawing with its dimensions, the specification and a link back to this page.</p>
      {state === 'failed' && (
        <p className="small" role="alert" style={{ color: 'var(--bad)' }}>
          The PDF could not be made. Use your browser's Print → Save as PDF instead.
        </p>
      )}
    </section>
  )
})
