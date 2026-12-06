import { memo } from 'react'
import type { Product } from '../../lib/types'
import { formatCatalogueLength } from '../../lib/units'
import type { Unit } from '../../lib/types'
import { FamilyArt } from '../../components/FamilyArt'
import { useNarrow } from '../../lib/hooks'

interface Props {
  product: Pick<Product, 'outline' | 'familySlug' | 'dimensions' | 'ends' | 'partNumber'>
  unit: Unit
  /** Dimension callouts and end view; off for the poster behind the 3D model. */
  detailed?: boolean
  /** Drawn at exact size: one inch on screen is one inch (on a screen with true CSS units). */
  lifeSize?: boolean
  className?: string
}

const f = (n: number) => n.toFixed(2)

/** Which end carries an external thread, told from the silhouette: the narrower end. */
function maleEnd(product: Props['product']): 'left' | 'right' | null {
  const codes = product.ends ? [product.ends.t1.code, product.ends.t2.code] : []
  if (!codes.some((c) => c === 'MPM' || c === 'HPM' || c === 'NPTM')) return null
  const p = product.outline?.profile
  if (!p) return null
  const a = p[0]![1]
  const b = p[p.length - 1]![1]
  if (Math.abs(a - b) / Math.max(a, b) < 0.12) return null
  return a < b ? 'left' : 'right'
}

/**
 * The dimensioned drawing. Shape from the model's outline; the numbers printed are the product's dimensions
 * (NRB's catalogue value, else the inferred or referenced value), in the unit the visitor chose.
 */
export const PartDrawing = memo(function PartDrawing({ product, unit, detailed = false, lifeSize = false, className }: Props) {
  const narrow = useNarrow()
  const o = product.outline
  if (!o) {
    return (
      <div className={className} style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%' }} data-nss>
        <FamilyArt slug={product.familySlug} className="fam-art" title={`Schematic drawing of a ${product.familySlug.replace(/-/g, ' ')}, not to scale`} />
      </div>
    )
  }
  const L = o.length
  const profile = o.profile
  const half = Math.max(...profile.map((p) => p[1]))
  const hexRadius = o.acrossCorners / 2 || half
  const acrossFlats = hexRadius * 0.8660254
  // a part with no hex across flats (a pipe nipple) is round: its end view is circles, not a hexagon
  const hexagon = Boolean(product.dimensions.F)

  if (lifeSize) {
    // one drawing unit is one CSS pixel, and 96 CSS pixels make one inch
    const pad = Math.max(half * 0.12, 0.12)
    return (
      <svg viewBox={`${f(-pad)} ${f(-half - pad)} ${f(L + 2 * pad)} ${f(2 * (half + pad))}`} style={{ width: `${L + 2 * pad}in`, maxWidth: 'none', margin: '0 auto' }} role="img" aria-label={`${product.partNumber} at life size`}>
        <Outline o={o} x0={pad} cy={0} s={96} male={maleEnd(product)} nss />
      </svg>
    )
  }

  const wide = !narrow
  const W = wide ? 720 : 400
  const H = wide ? 300 : 250
  const x0 = wide ? 30 : 20
  const cy = wide ? 118 : 92
  // on a phone the end view sits above the far end of the part: the part stops short of it
  const availW = wide ? 430 : W - 2 * x0 - 26
  const s = Math.min(availW / L, (wide ? 84 : 62) / half)
  const male = detailed ? maleEnd(product) : null

  // end view: the hexagon and the circles of the left (nut) face
  const ex = wide ? 588 : W - 54
  const ey = wide ? cy : 50
  const s2 = Math.min(s, (wide ? 92 : 36) / hexRadius)
  const face = o.leftFace.filter((d) => d < o.acrossCorners * 0.985 && d > 0)
  const hexPoints = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 2
    return `${f(ex + hexRadius * s2 * Math.cos(a))},${f(ey - hexRadius * s2 * Math.sin(a))}`
  }).join(' ')
  const showEnd = detailed || wide

  const dimY = cy + half * s + (wide ? 34 : 30)
  const len = formatCatalogueLength(product.dimensions.L, unit)
  const hex = formatCatalogueLength(product.dimensions.F, unit)
  const fs = wide ? 14 : 13

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={`Dimensioned drawing of ${product.partNumber}`} style={{ width: '100%', height: '100%' }}>
      <g stroke="var(--line)" strokeWidth={1}>
        <line x1={x0 - 14} y1={cy} x2={x0 + L * s + 14} y2={cy} strokeDasharray="12 4 3 4" />
      </g>
      <Outline o={o} x0={x0} cy={cy} s={s} male={male} />
      {detailed && len && (
        <g className="dim">
          <line x1={x0} y1={cy + half * s + 6} x2={x0} y2={dimY + 6} />
          <line x1={x0 + L * s} y1={cy + half * s + 6} x2={x0 + L * s} y2={dimY + 6} />
          <line x1={x0} y1={dimY} x2={x0 + L * s} y2={dimY} markerStart="url(#nrb-arrow)" markerEnd="url(#nrb-arrow)" />
          <text x={x0 + (L * s) / 2} y={dimY + 22} textAnchor="middle">
            L {len}
          </text>
        </g>
      )}
      {showEnd && (
        <g>
          {hexagon ? (
            <polygon points={hexPoints} fill="var(--faint)" stroke="currentColor" strokeWidth={1.2} />
          ) : (
            <circle cx={ex} cy={ey} r={hexRadius * s2} fill="var(--faint)" stroke="currentColor" strokeWidth={1.2} />
          )}
          {face.map((d) => (
            <circle key={d} cx={ex} cy={ey} r={(d / 2) * s2} fill="none" stroke="currentColor" strokeWidth={0.9} />
          ))}
          {detailed && hex && (
            <g className="dim">
              <line x1={ex - (acrossFlats / 2) * s2} y1={ey + hexRadius * s2 + 6} x2={ex - (acrossFlats / 2) * s2} y2={ey + hexRadius * s2 + 22} />
              <line x1={ex + (acrossFlats / 2) * s2} y1={ey + hexRadius * s2 + 6} x2={ex + (acrossFlats / 2) * s2} y2={ey + hexRadius * s2 + 22} />
              <line x1={ex - (acrossFlats / 2) * s2} y1={ey + hexRadius * s2 + 16} x2={ex + (acrossFlats / 2) * s2} y2={ey + hexRadius * s2 + 16} markerStart="url(#nrb-arrow)" markerEnd="url(#nrb-arrow)" />
              <text x={ex} y={ey + hexRadius * s2 + (wide ? 34 : 30)} textAnchor={wide ? 'middle' : 'end'}>
                F {hex}
              </text>
            </g>
          )}
        </g>
      )}
      <defs>
        <marker id="nrb-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 1.5 L9 5 L0 8.5 Z" fill="currentColor" />
        </marker>
      </defs>
      <style>{`.dim{stroke:var(--edge);fill:var(--accent-text);stroke-width:1}.dim text{stroke:none;font-family:var(--mono);font-size:${fs}px;font-weight:500}`}</style>
    </svg>
  )
})

/** The silhouette: top and bottom profile, centre line, hidden bore at each end, and the thread line on a male end. */
function Outline({ o, x0, cy, s, male, nss }: { o: NonNullable<Product['outline']>; x0: number; cy: number; s: number; male: 'left' | 'right' | null; nss?: boolean }) {
  const { profile } = o
  const L = o.length
  const pts = [...profile.map(([x, h]) => [x, -h] as const), ...[...profile].reverse().map(([x, h]) => [x, h] as const)]
  const d = `M${pts.map(([x, h]) => `${f(x0 + x * s)} ${f(cy + h * s)}`).join(' L')} Z`
  const endH = male === 'left' ? profile[0]![1] : profile[profile.length - 1]![1]
  // the stub runs from the male end to the first station where the body is much thicker
  const shoulder = (male === 'left' ? profile : [...profile].reverse()).find((p) => p[1] > endH * 1.25)?.[0] ?? (male === 'left' ? L : 0)
  const sx1 = x0 + (male === 'left' ? 0 : shoulder) * s
  const sx2 = x0 + (male === 'left' ? shoulder : L) * s
  const r = endH * 0.86 * s
  const bl = o.leftFace.length > 1 ? (o.leftFace[0]! / 2) * s : 0
  const br = o.rightFace.length > 1 ? (o.rightFace[0]! / 2) * s : 0
  const ve = nss ? { vectorEffect: 'non-scaling-stroke' as const } : {}
  const teeth = Math.max(4, Math.round((sx2 - sx1) / 9))
  return (
    <g fill="none" stroke="currentColor">
      <path d={d} fill="var(--faint)" strokeWidth={1.4} strokeLinejoin="round" {...ve} />
      <line x1={x0 - L * s * 0.04} y1={cy} x2={x0 + L * s * 1.04} y2={cy} strokeWidth={0.8} strokeDasharray="10 4 2 4" opacity={0.55} {...ve} />
      <line x1={x0} y1={cy - bl} x2={x0} y2={cy + bl} strokeWidth={1} strokeDasharray="3 3" opacity={0.6} {...ve} />
      <line x1={x0 + L * s} y1={cy - br} x2={x0 + L * s} y2={cy + br} strokeWidth={1} strokeDasharray="3 3" opacity={0.6} {...ve} />
      {male && (
        <g strokeWidth={0.7} opacity={0.75} {...ve}>
          <line x1={sx1} y1={cy - r} x2={sx2} y2={cy - r} />
          <line x1={sx1} y1={cy + r} x2={sx2} y2={cy + r} />
          {Array.from({ length: teeth }, (_, i) => {
            const x = sx1 + ((i + 0.5) * (sx2 - sx1)) / teeth
            return <line key={i} x1={x} y1={cy - r} x2={x + 2.5} y2={cy + r} />
          })}
        </g>
      )}
    </g>
  )
}

/** A rule at true size: 96 CSS pixels to the inch, ticks every quarter inch or every 10 millimetres. */
export function ScaleBar({ unit, inches }: { unit: Unit; inches: number }) {
  const px = inches * 96
  const majorIn = unit === 'in' ? 0.25 : 10 / 25.4
  const minorIn = majorIn / 5
  const majors = Math.max(1, Math.floor(inches / majorIn))
  const minors = Math.floor(inches / minorIn)
  return (
    <svg width={px} height={28} viewBox={`0 0 ${px} 28`} style={{ maxWidth: 'none', flex: 'none' }} aria-hidden="true" className="ruler">
      <line x1={0} y1={0.5} x2={px} y2={0.5} stroke="currentColor" />
      {Array.from({ length: minors + 1 }, (_, i) => (
        <line key={i} x1={i * minorIn * 96} y1={0} x2={i * minorIn * 96} y2={i % 5 === 0 ? 14 : 5} stroke="currentColor" />
      ))}
      {Array.from({ length: majors + 1 }, (_, i) => (
        <text key={`t${i}`} x={i * majorIn * 96 + 3} y={26} fill="currentColor" fontFamily="var(--mono)" fontSize={10}>
          {unit === 'in' ? inchTick(i / 4) : `${i * 10} mm`}
        </text>
      ))}
    </svg>
  )
}

function inchTick(q: number): string {
  const whole = Math.floor(q)
  const rest = q - whole
  const frac = rest === 0 ? '' : rest === 0.25 ? '1/4' : rest === 0.5 ? '1/2' : '3/4'
  return frac ? `${whole ? `${whole} ` : ''}${frac}"` : `${whole}"`
}
