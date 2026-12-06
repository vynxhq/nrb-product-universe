import type { Summary } from './types'
import { END_ORDER } from './legend'
import { normalisePartNumber } from './decoder'
import { compareProducts, products, THREAD_ORDER } from './products'
import { inchTextOfDash } from './base'

export type FacetKey = 'f' | 's' | 't' | 'e' | 'p' | 'm' | 'd' | 'g'

export interface Filters {
  /** Families, by slug. */
  f: string[]
  /** Dash sizes. */
  s: number[]
  /** Thread series. */
  t: string[]
  /** End connection codes. */
  e: string[]
  /** Working pressure, in psi. */
  p: number[]
  /** Materials. */
  m: string[]
  /** Only products whose dimensions NRB's own catalogue publishes. */
  d: boolean
  /** Only products with an interactive 3D model. */
  g: boolean
}

export const EMPTY_FILTERS: Filters = { f: [], s: [], t: [], e: [], p: [], m: [], d: false, g: false }

export type SortKey = 'family' | 'pn' | 'size' | 'pressure'

export const SORTS: { key: SortKey; label: string }[] = [
  { key: 'family', label: 'Family, then part number' },
  { key: 'pn', label: 'Part number A to Z' },
  { key: 'size', label: 'Smallest size first' },
  { key: 'pressure', label: 'Highest pressure first' },
]

const list = (sp: URLSearchParams, key: string): string[] =>
  (sp.get(key) ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)

export function parseFilters(sp: URLSearchParams): Filters {
  return {
    f: list(sp, 'f'),
    s: list(sp, 's').map(Number).filter((n) => Number.isFinite(n)),
    t: list(sp, 't'),
    e: list(sp, 'e'),
    p: list(sp, 'p').map(Number).filter((n) => Number.isFinite(n)),
    m: list(sp, 'm'),
    d: sp.get('d') === '1',
    g: sp.get('g') === '1',
  }
}

/** The query string that reproduces a catalogue view exactly. Empty values are left out, so links stay short. */
export function toSearchParams(filters: Filters, query = '', sort: SortKey = 'family', unit?: string): URLSearchParams {
  const sp = new URLSearchParams()
  const put = (key: string, values: (string | number)[]) => {
    if (values.length) sp.set(key, values.map(String).join(','))
  }
  put('f', filters.f)
  put('s', filters.s)
  put('t', filters.t)
  put('e', filters.e)
  put('p', filters.p)
  put('m', filters.m)
  if (filters.d) sp.set('d', '1')
  if (filters.g) sp.set('g', '1')
  if (query.trim()) sp.set('q', query.trim())
  if (sort !== 'family') sp.set('sort', sort)
  if (unit) sp.set('u', unit)
  return sp
}

export function activeFilterCount(filters: Filters): number {
  return filters.f.length + filters.s.length + filters.t.length + filters.e.length + filters.p.length + filters.m.length + (filters.d ? 1 : 0) + (filters.g ? 1 : 0)
}

function matches(p: Summary, f: Filters): boolean {
  if (f.f.length && !f.f.includes(p.familySlug)) return false
  if (f.s.length && !p.sizeKeys.some((k) => f.s.includes(k))) return false
  if (f.t.length && !p.threadKeys.some((k) => f.t.includes(k))) return false
  if (f.e.length && !p.endCodes.some((c) => f.e.includes(c))) return false
  if (f.p.length && !f.p.includes(p.psi)) return false
  if (f.m.length && !p.materials.some((m) => f.m.includes(m))) return false
  if (f.d && !p.confirmed) return false
  if (f.g && !p.hasModel) return false
  return true
}

export function applyFilters(list: Summary[], f: Filters): Summary[] {
  return list.filter((p) => matches(p, f))
}

/** Result counts for one facet while every other facet keeps its selection, so each choice shows what it would give. */
export function facetCounts(list: Summary[], f: Filters, facet: FacetKey): Map<string, number> {
  const counts = new Map<string, number>()
  // a switch has one value: the count is how many products pass with it on, whatever its current position
  if (facet === 'd' || facet === 'g') {
    counts.set('1', applyFilters(list, { ...f, [facet]: true }).length)
    return counts
  }
  const others: Filters = { ...f, [facet]: [] }
  const base = applyFilters(list, others)
  const add = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1)
  for (const p of base) {
    if (facet === 'f') add(p.familySlug)
    else if (facet === 's') for (const k of p.sizeKeys) add(String(k))
    else if (facet === 't') for (const k of p.threadKeys) add(k)
    else if (facet === 'e') for (const c of p.endCodes) add(c)
    else if (facet === 'p') add(String(p.psi))
    else if (facet === 'm') for (const m of p.materials) add(m)
  }
  return counts
}

export interface FacetOption {
  value: string
  label: string
}

/** Values a facet can take. Built from the data, never typed in. */
export function facetOptions(facet: FacetKey): FacetOption[] {
  const seen = new Map<string, string>()
  const put = (value: string, label: string) => {
    if (!seen.has(value)) seen.set(value, label)
  }
  for (const p of products) {
    if (facet === 'f') put(p.familySlug, p.family)
    else if (facet === 's') for (const k of p.sizeKeys) put(String(k), `${inchTextOfDash(k)}  (−${String(k).padStart(2, '0')})`)
    else if (facet === 't') for (const k of p.threadKeys) put(k, k)
    else if (facet === 'e') for (const c of p.endCodes) put(c, c)
    else if (facet === 'p') put(String(p.psi), `${p.psi / 1000}K psi`)
    else if (facet === 'm') for (const m of p.materials) put(m, m)
  }
  const out = [...seen].map(([value, label]) => ({ value, label }))
  if (facet === 's') out.sort((a, b) => Number(a.value) - Number(b.value))
  else if (facet === 'p') out.sort((a, b) => Number(b.value) - Number(a.value))
  else if (facet === 'e') out.sort((a, b) => END_ORDER.indexOf(a.value as never) - END_ORDER.indexOf(b.value as never))
  else if (facet === 't') out.sort((a, b) => THREAD_ORDER.indexOf(a.value as never) - THREAD_ORDER.indexOf(b.value as never))
  else out.sort((a, b) => a.label.localeCompare(b.label))
  return out
}

const smallestSize = (p: Summary) => (p.sizeKeys.length ? Math.min(...p.sizeKeys) : 99)

export function sortProducts(list: Summary[], sort: SortKey): Summary[] {
  const out = [...list]
  if (sort === 'pn') out.sort((a, b) => a.partNumber.localeCompare(b.partNumber, 'en', { numeric: true }))
  else if (sort === 'size') out.sort((a, b) => smallestSize(a) - smallestSize(b) || compareProducts(a, b))
  else if (sort === 'pressure') out.sort((a, b) => b.psi - a.psi || compareProducts(a, b))
  else out.sort(compareProducts)
  return out
}

/** Tolerant search: ignores case, spacing, quotes and dashes; every word must match. */
export function searchProducts(list: Summary[], query: string): Summary[] {
  const words = query
    .toUpperCase()
    .replace(/[“”„]/g, '"')
    .split(/\s+/)
    .filter(Boolean)
  if (!words.length) return list
  return list.filter((p) => {
    const haystack = normalisePartNumber([p.partNumber, p.family, p.size, p.threadOrType ?? '', p.materials.join(' ')].join(' '))
    return words.every((w) => haystack.includes(normalisePartNumber(w)))
  })
}

/** Link to the catalogue with a filter applied, used all over the site so filter URLs have one format. */
export function catalogueQuery(filters: Partial<Filters>, extra: Record<string, string | undefined> = {}): string {
  const sp = toSearchParams({ ...EMPTY_FILTERS, ...filters })
  for (const [k, v] of Object.entries(extra)) if (v) sp.set(k, v)
  const s = sp.toString()
  // the trailing slash is the page's own address: without it the host redirects before the page loads
  return s ? `/catalogue/?${s}` : '/catalogue/'
}
