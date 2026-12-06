import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icons'
import type { PartGroup } from '../../lib/products'
import { ProductArt } from '../../components/FamilyArt'
import { lineFromProduct } from '../../lib/enquiry'
import { useRequest } from '../../lib/request'
import { track } from '../../lib/track'
import type { Summary, Unit } from '../../lib/types'
import { formatPressure } from '../../lib/units'
import { PartNumberText } from '../catalogue/ProductList'

/** Adds the line, then confirms it on screen and in the header count. */
export function useAddLine() {
  const add = useRequest((s) => s.add)
  const [flash, setFlash] = useState<string | null>(null)
  useEffect(() => {
    if (!flash) return
    const t = window.setTimeout(() => setFlash(null), 2200)
    return () => window.clearTimeout(t)
  }, [flash])
  // the same function from render to render, so a memoised view that receives it is not re-rendered for nothing
  const addLine = useCallback(
    (p: Summary, material = '', qty = 1) => {
      add(lineFromProduct(p, material, qty))
      track('Added to request list', { family: p.family })
      setFlash(`${p.partNumber} added to the request list`)
    },
    [add],
  )
  return {
    flash,
    add: addLine,
  }
}

/** Compact add button for lists. Once the line is in the list it takes it off again: a mistake is undone where it was made. */
export function AddButton({ product, material = '', label = 'Add', done }: { product: Summary; material?: string; label?: string; done?: boolean }) {
  const add = useRequest((s) => s.add)
  const remove = useRequest((s) => s.remove)
  const line = lineFromProduct(product, material, 1)
  const inList = useRequest((s) => s.lines.some((l) => l.key === line.key))
  const on = inList || Boolean(done)
  return (
    <button
      type="button"
      className="btn btn-sm"
      aria-label={on ? `Remove ${product.partNumber} from the request list` : `Add ${product.partNumber} to the request list`}
      aria-pressed={on}
      onClick={() => (inList ? remove(line.key) : add(line))}
    >
      <Icon name={on ? 'close' : 'plus'} size={16} /> {on ? 'Remove' : label}
    </button>
  )
}

/** A list of related products with a small drawing, its main fact, and a one-tap add. */
export function PartLinks({ group, unit, review }: { group: PartGroup; unit: Unit; review: boolean }) {
  return (
    <div className="stack" style={{ gap: 4 }}>
      <h3 className="small" style={{ color: 'var(--text-2)', fontWeight: 600 }}>
        {group.title}
      </h3>
      <ul className="part-links">
        {group.items.slice(0, 8).map((p) => (
          <li key={p.id} className="part-link">
            <Link to={`/products/${p.id}/`} className="part-link-main">
              <span className="part-link-art" data-nss>
                <ProductThumb product={p} />
              </span>
              <span className="stack" style={{ gap: 0 }}>
                <PartNumberText p={p} review={review} />
                <span className="small muted mono">
                  {formatPressure(p, unit).primary}
                </span>
              </span>
            </Link>
            <AddButton product={p} />
          </li>
        ))}
      </ul>
      {group.items.length > 8 && (
        <Link className="small" to={`/catalogue/?f=${[...new Set(group.items.map((p) => p.familySlug))].join(',')}`}>
          Show all {group.items.length}
        </Link>
      )}
    </div>
  )
}

export function ProductThumb({ product }: { product: Summary }) {
  return <ProductArt product={product} />
}
