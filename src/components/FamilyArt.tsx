import { memo, useId, type SVGProps } from 'react'
import type { Summary } from '../lib/types'

type ArtProps = { className?: string; title?: string } & Omit<SVGProps<SVGSVGElement>, 'className' | 'title'>

const stroke = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

/** Short slanted lines: the drawing convention for a thread. */
function Ticks({ x1, x2, yA, yB, step = 8 }: { x1: number; x2: number; yA: number; yB: number; step?: number }) {
  const lines = []
  for (let x = x1; x <= x2; x += step) lines.push(<line key={x} x1={x} y1={yA} x2={x + 4} y2={yB} />)
  return <g {...stroke} strokeWidth={0.9}>{lines}</g>
}

function Centre({ d }: { d: string }) {
  return <path d={d} {...stroke} strokeWidth={0.8} strokeDasharray="10 3 2 3" opacity={0.6} />
}

const BODY = { ...stroke, strokeWidth: 2 }
const THIN = { ...stroke, strokeWidth: 1 }
const FILL = 'var(--faint)'

/**
 * One schematic drawing per family, in one style: outline of the part, its bore and seat, thread convention,
 * centre line. Schematic, not to scale: it shows what the part is, never a size.
 */
export const FamilyArt = memo(function FamilyArt({ slug, className, title, ...rest }: { slug: string } & ArtProps) {
  const id = useId()
  const common: SVGProps<SVGSVGElement> = {
    viewBox: '0 0 240 140',
    className,
    role: title ? 'img' : undefined,
    'aria-labelledby': title ? id : undefined,
    'aria-hidden': title ? undefined : true,
    focusable: false,
    ...rest,
  }
  return (
    <svg {...common} data-nss>
      {title && <title id={id}>{title}</title>}
      <g {...stroke} vectorEffect="non-scaling-stroke">
        {slug === 'jic-nut' && (
          <>
            <path d="M76 30 H164 L190 52 V88 L164 110 H76 L50 88 V52 Z" {...BODY} fill={FILL} />
            <path d="M50 52 H140 L186 46 M50 88 H140 L186 94 M140 52 V88" {...THIN} />
            <Ticks x1={56} x2={132} yA={52} yB={58} />
            <Ticks x1={56} x2={132} yA={88} yB={82} />
            <Centre d="M36 70 H206" />
          </>
        )}
        {slug === 'jic-insert' && (
          <>
            <path d="M58 50 H96 V34 H150 L190 48 V92 L150 106 H96 V90 H58 Z" {...BODY} fill={FILL} />
            <path d="M58 62 H190 M58 78 H190" {...THIN} />
            <Centre d="M44 70 H204" />
          </>
        )}
        {slug === 'ferrule-collar' && (
          <>
            <path d="M56 44 L66 36 H174 L184 44 V96 L174 104 H66 L56 96 Z" {...BODY} fill={FILL} />
            <path d="M56 54 H184 M56 86 H184" {...THIN} />
            <path d="M100 36 V44 M140 36 V44 M100 96 V104 M140 96 V104 M80 36 V44 M160 36 V44 M80 96 V104 M160 96 V104" {...THIN} opacity={0.7} />
            <Centre d="M42 70 H198" />
          </>
        )}
        {slug === 'steel-tube-end' && (
          <>
            <path d="M110 36 H186 L196 44 V96 L186 104 H110 Z" {...BODY} fill={FILL} />
            <path d="M44 46 L70 58 H110 M44 94 L70 82 H110 M44 46 V94" {...BODY} />
            <path d="M124 36 V104 M138 36 V104 M152 36 V104 M166 36 V104" {...THIN} opacity={0.7} />
            <Centre d="M32 70 H208" />
          </>
        )}
        {slug === 'male-insert' && (
          <>
            <path d="M60 36 H150 L160 44 V96 L150 104 H60 L50 96 V44 Z M160 56 H196 L202 60 V80 L196 84 H160" {...BODY} fill={FILL} />
            <path d="M50 54 H122 M50 86 H122 M122 54 V86" {...THIN} />
            <path d="M162 61 H200 M162 79 H200" {...THIN} />
            <path d="M162 66 H202 M162 74 H202" {...THIN} />
            <Ticks x1={164} x2={196} yA={56} yB={61} />
            <Ticks x1={164} x2={196} yA={84} yB={79} />
            <Centre d="M38 70 H212" />
          </>
        )}
        {slug === '90-degree-bend' && (
          <>
            <path d="M50 40 H96 V100 H50 L42 92 V48 Z" {...BODY} fill={FILL} />
            <path d="M96 48 H168 V124 H124 V92 H96 Z" {...BODY} fill={FILL} />
            <path d="M42 60 H96 M42 80 H96 M96 60 H144 V124 M96 80 H134 V124" {...THIN} />
            <Ticks x1={46} x2={90} yA={60} yB={54} />
            <Ticks x1={46} x2={90} yA={80} yB={86} />
            <path d="M124 114 H168 M128 118 H164" {...THIN} />
            <Centre d="M32 70 H150 M146 70 V134" />
          </>
        )}
        {slug === '45-degree-bend' && (
          <>
            <path d="M50 40 H96 V100 H50 L42 92 V48 Z" {...BODY} fill={FILL} />
            <path d="M96 48 H155 L205 98 L174 129 L137 92 H96 Z" {...BODY} fill={FILL} />
            <path d="M42 60 H96 M42 80 H96 M96 60 H150 L197 107 M96 80 H142 L183 121" {...THIN} />
            <Ticks x1={46} x2={90} yA={60} yB={54} />
            <Ticks x1={46} x2={90} yA={80} yB={86} />
            <Centre d="M32 70 H146 L200 124" />
          </>
        )}
        {slug === 'adaptor' && (
          <>
            <path d="M64 38 H150 L160 46 V94 L150 102 H64 L54 94 V46 Z M160 56 H204 L210 60 V80 L204 84 H160" {...BODY} fill={FILL} />
            <path d="M54 54 H128 L154 48 M54 86 H128 L154 92 M128 54 V86" {...THIN} />
            <path d="M162 61 H206 M162 79 H206 M162 66 H210 M162 74 H210" {...THIN} />
            <Ticks x1={164} x2={202} yA={56} yB={61} />
            <Ticks x1={164} x2={202} yA={84} yB={79} />
            <Centre d="M40 70 H222" />
          </>
        )}
        {slug === 'male-connector' && (
          <>
            <path d="M56 36 H150 L160 44 V96 L150 104 H56 L46 96 V44 Z M160 54 H200 L206 58 V82 L200 86 H160" {...BODY} fill={FILL} />
            <path d="M46 52 H126 L150 46 M46 88 H126 L150 94 M126 52 V88" {...THIN} />
            <path d="M162 60 H202 M162 80 H202 M162 65 H206 M162 75 H206" {...THIN} />
            <Ticks x1={163} x2={199} yA={54} yB={60} />
            <Ticks x1={163} x2={199} yA={86} yB={80} />
            <Centre d="M34 70 H218" />
          </>
        )}
        {slug === 'female-connector' && (
          <>
            <path d="M56 36 H150 L160 44 V96 L150 104 H56 L46 96 V44 Z M160 50 H194 L200 54 V86 L194 90 H160" {...BODY} fill={FILL} />
            <path d="M46 52 H126 L150 46 M46 88 H126 L150 94 M126 52 V88" {...THIN} />
            <path d="M162 60 H198 M162 80 H198" {...THIN} />
            <path d="M162 66 H200 M162 74 H200" {...THIN} />
            <Ticks x1={164} x2={194} yA={60} yB={66} />
            <Ticks x1={164} x2={194} yA={80} yB={74} />
            <Centre d="M34 70 H212" />
          </>
        )}
        {slug === 'pipe-nipple' && (
          <>
            <path d="M44 52 H96 M144 52 H196 V88 H144 M96 88 H44 Z" {...BODY} fill={FILL} />
            <path d="M44 60 H96 M144 60 H196 M44 80 H96 M144 80 H196" {...THIN} />
            <path d="M96 40 L106 70 L96 100 M144 40 L134 70 L144 100" {...THIN} />
            <Ticks x1={46} x2={92} yA={52} yB={60} />
            <Ticks x1={146} x2={192} yA={52} yB={60} />
            <Ticks x1={46} x2={92} yA={88} yB={80} />
            <Ticks x1={146} x2={192} yA={88} yB={80} />
            <Centre d="M30 70 H210" />
          </>
        )}
      </g>
    </svg>
  )
})

/** The true silhouette of a modelled part, from the model's outline. Used in cards and tiles. */
export const PartArt = memo(function PartArt({ product, className, title, ...rest }: { product: Pick<Summary, 'profile'> } & ArtProps) {
  const id = useId()
  const profile = product.profile
  if (!profile) return null
  const length = profile[profile.length - 1]![0]
  const half = Math.max(...profile.map((p) => p[1]))
  const pad = Math.max(length * 0.09, half * 0.3)
  const top = profile.map(([x, h]) => `${x.toFixed(3)},${(-h).toFixed(3)}`).join(' L')
  const bottom = [...profile].reverse().map(([x, h]) => `${x.toFixed(3)},${h.toFixed(3)}`).join(' L')
  return (
    <svg
      viewBox={`${(-pad).toFixed(3)} ${(-half - pad).toFixed(3)} ${(length + 2 * pad).toFixed(3)} ${(2 * (half + pad)).toFixed(3)}`}
      preserveAspectRatio="xMidYMid meet"
      className={className}
      role={title ? 'img' : undefined}
      aria-labelledby={title ? id : undefined}
      aria-hidden={title ? undefined : true}
      focusable={false}
      {...rest}
    >
      {title && <title id={id}>{title}</title>}
      <path d={`M${top} L${bottom} Z`} fill="var(--faint)" stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <path d={`M${(-pad).toFixed(3)} 0 H${(length + pad).toFixed(3)}`} stroke="currentColor" strokeWidth={0.8} vectorEffect="non-scaling-stroke" strokeDasharray="8 3 2 3" opacity={0.55} fill="none" />
    </svg>
  )
})

/** The best picture available for a product at list size: its own silhouette when it has a model, the family drawing otherwise. */
export const ProductArt = memo(function ProductArt({ product, className, title }: { product: Pick<Summary, 'profile' | 'familySlug' | 'partNumber'>; className?: string; title?: boolean }) {
  const label = title ? `Drawing of ${product.partNumber}` : undefined
  if (product.profile) return <PartArt product={product} className={className} title={label} />
  return <FamilyArt slug={product.familySlug} className={className} title={title ? `Schematic drawing of a ${product.familySlug.replace(/-/g, ' ')}` : undefined} />
})
