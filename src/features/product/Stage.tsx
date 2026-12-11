import { Component, lazy, memo, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../../components/Icons'
import { withBase } from '../../lib/base'
import { useHydrated } from '../../lib/hooks'
import { outlineFromSummary } from '../../lib/products'
import type { Product, Summary, Unit } from '../../lib/types'
import { PartDrawing } from './PartDrawing'

const Viewer3D = lazy(() => import('./Viewer3D'))

type Drawing = Pick<Product, 'outline' | 'familySlug' | 'dimensions' | 'ends' | 'partNumber'>

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

/** A failing 3D view must not take the page down: the drawing stays. */
class ViewerBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export interface StageProps {
  summary: Summary
  /** Full record when loaded: carries the model path and the end faces. */
  product: Product | null
  unit: Unit
  /** No toolbar: used for small previews. */
  compact?: boolean
  /** Open with the model on, without waiting for the button: for the 3D page and 3D links. */
  startIn3D?: boolean
}

/** Enough to draw the true outline before the full record arrives. */
function drawingOf(summary: Summary, product: Product | null): Drawing {
  // the dimensions the page shows (NRB's value, else the product's own parameter) decide the form of the end view
  if (product) return { ...product, dimensions: summary.dims }
  const outline = outlineFromSummary(summary)
  return {
    outline,
    familySlug: summary.familySlug,
    dimensions: summary.dims,
    ends: summary.ends,
    partNumber: summary.partNumber,
  }
}

/**
 * The picture of a part. The drawing is there at once; the 3D model loads when the visitor chooses
 * "View in 3D", only if a model exists and the device can draw it.
 */
export const Stage = memo(function Stage({ summary, product, unit, compact, startIn3D = false }: StageProps) {
  // the view starts when the visitor asks for it: a scroll or a pointer passing over the page is not a request
  const [asked, setAsked] = useState(false)
  // the model turns slowly by itself until the visitor touches it
  const [touched, setTouched] = useState(false)
  // a view opened in 3D stays in 3D, also when the 3D page steps to another model in it.
  // It starts, and the full record is first used, once the page has hydrated: the pre-rendered page may
  // already hold the record, the browser's first render does not yet, and the two must match
  const hydrated = useHydrated()
  const wants3D = asked || (startIn3D && hydrated)
  const record = startIn3D && !hydrated ? null : product
  const art = useRef<HTMLDivElement>(null)
  const [finish, setFinish] = useState<'steel' | 'brass'>('steel')
  const [xray, setXray] = useState(false)
  const [explode, setExplode] = useState(false)
  const [life, setLife] = useState(false)
  // every new view (Reset, life size, exploded) is a fresh model, so the camera and the turns start again
  const [view, setView] = useState(0)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [limits, setLimits] = useState<{ saveData: boolean; webgl: boolean }>({
    saveData: false,
    webgl: true,
  })

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-data: reduce)')
    const connection = 'connection' in navigator ? (navigator.connection as { saveData?: boolean } | undefined) : undefined
    const update = () =>
      setLimits({
        saveData: mq.matches || connection?.saveData === true,
        webgl: webglAvailable(),
      })
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  const glb = record?.glb ?? null
  const canBrass = summary.materials.some(m => /brass/i.test(m))
  const show3D = Boolean(glb) && wants3D && !failed && !limits.saveData && limits.webgl
  // once the model is drawn, the drawing underneath is hidden: two pictures on one another spoil the 3D view
  const modelDrawn = show3D && ready
  const touch = () => setTouched(true)
  const drawing = useMemo(() => drawingOf(summary, record), [summary, record])
  const hasOutline = Boolean(drawing.outline)

  const newView = () => {
    setReady(false)
    setView(v => v + 1)
  }
  // life size shows the part whole, so an exploded view is closed first
  const toggleLife = () => {
    setLife(v => !v)
    setExplode(false)
    newView()
  }
  const toggleExplode = () => {
    setExplode(v => !v)
    newView()
  }

  // Augmented reality on Android through Scene Viewer; needs the public HTTPS address of the model.
  const arUrl = useMemo(() => {
    if (!glb || !/Android/i.test(navigator.userAgent) || window.location.protocol !== 'https:') return null
    const file = encodeURIComponent(new URL(withBase(glb), window.location.href).href)
    return `intent://arvr.google.com/scene-viewer/1.2?file=${file}&mode=ar_only&title=${encodeURIComponent(summary.partNumber)}#Intent;scheme=https;package=com.google.ar.core;action=android.intent.action.VIEW;end;`
  }, [glb, summary.partNumber])

  const hint = ready
    ? 'Drag to rotate · pinch or scroll to zoom · arrow keys turn it'
    : show3D
      ? 'Loading the 3D model…'
      : limits.saveData
        ? 'Data saver is on: showing the drawing'
        : glb && !limits.webgl
          ? 'This device cannot draw 3D: showing the drawing'
          : null

  return (
    <figure className="stage" style={{ margin: 0, minWidth: 0 }}>
      <div className={modelDrawn ? 'stage-art stage-3d-live' : 'stage-art'} ref={art} onPointerDownCapture={touch} onKeyDownCapture={touch} onWheelCapture={touch}>
        <div className="stage-poster">
          <PartDrawing product={drawing} unit={unit} detailed={false} lifeSize={life && !show3D} />
        </div>
        {show3D && glb && (
          <div className="stage-canvas">
            <ViewerBoundary onFail={() => setFailed(true)}>
              <Suspense fallback={<span className="visually-hidden">Loading the 3D model</span>}>
                <Viewer3D
                  key={view}
                  url={glb}
                  finish={finish}
                  xray={xray}
                  explode={explode}
                  lifeSize={life}
                  label={`3D view of ${summary.partNumber}`}
                  turning={startIn3D && !touched && !life}
                  onReady={() => {
                    setReady(true)
                    setTouched(false)
                    art.current?.querySelector('canvas')?.setAttribute('data-ready', 'true')
                  }}
                  onModelReady={() => {
                    setReady(true)
                    setTouched(false)
                    art.current?.querySelector('canvas')?.setAttribute('data-ready', 'true')
                  }}
                />
              </Suspense>
            </ViewerBoundary>
          </div>
        )}
        <div className="stage-tag">
          <span className="badge">{hasOutline ? (ready ? 'Interactive 3D' : 'Dimensioned drawing') : 'Schematic, not to scale'}</span>
          {life && <span className="badge badge-accent">Life size</span>}
          {explode && show3D && <span className="badge badge-accent">Exploded</span>}
          {record && !record.review.specificationConfirmedByNrb && (
            <span className="badge" title={`The form of the part to its ${record.sources.dimensionSource.toLowerCase()} dimensions, pending NRB's confirmation`}>
              Approximate model
            </span>
          )}
        </div>
        {glb && !compact && !show3D && !failed && !limits.saveData && limits.webgl && (
          <button type="button" className="btn btn-primary stage-3d" onClick={() => setAsked(true)}>
            <Icon name="cube" size={18} /> View in 3D
          </button>
        )}
        {hint && (
          <span className="stage-hint" data-hidden={ready}>
            {hint}
          </span>
        )}
      </div>
      {!compact && (
        <figcaption className="stage-tools">
          <div className="seg" role="group" aria-label="Material finish">
            <button type="button" aria-pressed={finish === 'steel'} onClick={() => setFinish('steel')} disabled={!show3D}>
              Steel
            </button>
            {canBrass && (
              <button type="button" aria-pressed={finish === 'brass'} onClick={() => setFinish('brass')} disabled={!show3D}>
                Brass
              </button>
            )}
          </div>
          {glb && (
            <>
              <div className="seg">
                <button type="button" aria-pressed={xray} onClick={() => setXray(v => !v)} disabled={!show3D}>
                  X-ray
                </button>
                <button type="button" aria-pressed={explode} onClick={toggleExplode} disabled={life || !show3D}>
                  Explode
                </button>
              </div>
              <button type="button" className="btn btn-sm" onClick={newView} disabled={!show3D}>
                <Icon name="reset" size={16} /> Reset
              </button>
            </>
          )}
          <button type="button" className="btn btn-sm" aria-pressed={life} onClick={toggleLife} disabled={!hasOutline}>
            {life ? <Icon name="close" size={16} /> : <Icon name="share" size={16} style={{ rotate: '90deg' }} />} Life size
          </button>
          {arUrl && (
            <a className="btn btn-sm" href={arUrl}>
              View in AR
            </a>
          )}
        </figcaption>
      )}
    </figure>
  )
})
