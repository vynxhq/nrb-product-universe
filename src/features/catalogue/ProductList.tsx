import { memo } from 'react'
import { Link } from 'react-router'
import type { Summary, Unit } from '../../lib/types'
import { formatCatalogueLength, formatPressure } from '../../lib/units'
import { displaySize, shortCode } from '../../lib/products'
import { ProductArt } from '../../components/FamilyArt'

/** Part number as the site prints it. The draft mark is for review mode only. */
export function PartNumberText({ p, review }: { p: Pick<Summary, 'partNumber' | 'draft'>; review?: boolean }) {
  return (
    <>
      <span className="pn">{p.partNumber}</span>
      {review && p.draft && <span className="draft-mark">draft no.</span>}
    </>
  )
}

/** Thread as the data states it, or the short end codes for adaptors and connectors. */
export function threadText(p: Summary): string {
  if (p.ends) return p.endCodes.map(shortCode).join(' · ')
  return p.threadOrType ?? '—'
}

/** F and L as shown for the product. A null means the data has no value for that letter. */
export function dimensionText(p: Summary, key: 'F' | 'L', unit: Unit): { text: string; note: string | null } {
  const value = formatCatalogueLength(p.dims[key], unit)
  if (value) return { text: value, note: null }
  return { text: '—', note: 'No value for this dimension' }
}

export const PressureText = memo(function PressureText({ p, unit }: { p: Pick<Summary, 'psi' | 'bar'>; unit: Unit }) {
  const { primary, secondary } = formatPressure(p, unit)
  return (
    <span className="num" title={secondary}>
      {primary}
    </span>
  )
})

/** Mobile: cards with the three facts that matter first. Rendered once per list and unit: a list of 280 must not be drawn again when something else on the page changes. */
export const ProductCards = memo(function ProductCards({ items, review, unit }: { items: Summary[]; review?: boolean; unit: Unit }) {
  return (
    <ul className="cards" aria-label="Products">
      {items.map((p) => (
        <li key={p.id}>
          <Link to={`/products/${p.id}/`} className="pcard" data-pid={p.id}>
            <span className="pcard-glyph" data-nss>
              <ProductArt product={p} />
            </span>
            <span className="pcard-body">
              <span className="pn">
                <PartNumberText p={p} review={review} />
              </span>
              <span className="fam">
                {p.family}
                {p.hasModel ? ' · 3D' : ''}
              </span>
              <span className="sz">{displaySize(p)}</span>
              <span className="facts">
                <span>
                  <b>{formatPressure(p, unit).primary}</b>
                </span>
                {p.dims.F && (
                  <span>
                    F <b>{formatCatalogueLength(p.dims.F, unit)}</b>
                  </span>
                )}
                {p.dims.L && (
                  <span>
                    L <b>{formatCatalogueLength(p.dims.L, unit)}</b>
                  </span>
                )}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
})

/** Desktop: a dense table an engineer will like. */
export const ProductTable = memo(function ProductTable({ items, review, unit, showFamily = true, maxHeight }: { items: Summary[]; review?: boolean; unit: Unit; showFamily?: boolean; maxHeight?: boolean }) {
  return (
    <div className={`tbl-wrap ${maxHeight ? 'tbl-scroll' : ''}`}>
      <table className="tbl">
        <thead>
          <tr>
            <th scope="col">Part number</th>
            {showFamily && <th scope="col">Family</th>}
            <th scope="col">Size</th>
            <th scope="col">Thread / ends</th>
            <th scope="col">Pressure</th>
            <th scope="col">Hex F</th>
            <th scope="col">Length L</th>
            <th scope="col">Material</th>
            {review && (
              <>
                <th scope="col">NRB confirmed</th>
                <th scope="col">3D</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {items.map((p) => {
            const f = dimensionText(p, 'F', unit)
            const l = dimensionText(p, 'L', unit)
            return (
              <tr key={p.id} data-pid={p.id}>
                <td>
                  <Link to={`/products/${p.id}/`} className="pn">
                    <PartNumberText p={p} review={review} />
                  </Link>
                </td>
                {showFamily && <td>{p.family}</td>}
                <td className="wrapcell">{displaySize(p)}</td>
                <td className="wrapcell">{threadText(p)}</td>
                <td>
                  <PressureText p={p} unit={unit} />
                </td>
                <td title={f.note ?? undefined}>{f.text}</td>
                <td title={l.note ?? undefined}>{l.text}</td>
                <td className="wrapcell">{p.materials.join(', ')}</td>
                {review && (
                  <>
                    <td>{p.confirmed ? 'yes' : 'no'}</td>
                    <td>{p.hasModel ? 'yes' : 'no'}</td>
                  </>
                )}
              </tr>
            )
          })}
        </tbody>
        {items.length === 0 && (
          <tfoot>
            <tr>
              <td colSpan={review ? 10 : 8}>No product matches.</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
})

/** Cards on a phone, the table from tablet width up. One data set, two presentations. */
export function ProductList({ items, review, unit, showFamily, maxHeight }: { items: Summary[]; review?: boolean; unit: Unit; showFamily?: boolean; maxHeight?: boolean }) {
  return (
    <>
      <ProductCards items={items} review={review} unit={unit} />
      <div className="list-table">
        <ProductTable items={items} review={review} unit={unit} showFamily={showFamily} maxHeight={maxHeight} />
      </div>
    </>
  )
}
