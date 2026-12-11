import type { EndCode, Family, Outline, Summary } from './types'
import { dashOf, parseInch } from './base'
import data from '../data/generated/index.json'

interface RawFamily {
  slug: string
  name: string
  description: string
}
/** Compact row: [id, part number, family slug, size, dash size, psi, bar, thread, end 1, end 2, materials, source, model, draft, F, L, OD, ID, dimension source, then silhouette stations] */
type RawEnd = [string, number, string]
type RawRow = [string, string, string, string, number | null, number, number, string | null, RawEnd | null, RawEnd | null, string[], string, number, number, string | null, string | null, string | null, string | null, string, string | null, ...number[]] & { slice(start: number): number[] }
interface RawFile {
  generatedFrom: string
  dataStatus: string
  families: RawFamily[]
  products: RawRow[]
}

const raw = data as unknown as RawFile

const FAMILY_NAME: Record<string, string> = Object.fromEntries(raw.families.map((f) => [f.slug, f.name]))

/** Thread series and connection families a product belongs to, as filter keys. */
export const THREAD_ORDER = ['UNF', 'BSPP', 'NPT', 'LH', 'BSPP/BSPT', 'Smooth bore', 'Grooved'] as const

function threadKeysOf(thread: string | null, codes: EndCode[]): string[] {
  const keys = new Set<string>()
  if (thread) {
    if (thread.includes('UNF')) keys.add('UNF')
    if (/BSPP\/BSPT/.test(thread)) keys.add('BSPP/BSPT')
    else if (thread.includes('BSPP')) keys.add('BSPP')
    if (thread.includes('NPT')) keys.add('NPT')
    if (/\bLH\b/.test(thread)) keys.add('LH')
    if (thread === 'Smooth Bore') keys.add('Smooth bore')
    if (thread === 'Grooved') keys.add('Grooved')
  }
  if (codes.includes('NPTM') || codes.includes('NPTF')) keys.add('NPT')
  return THREAD_ORDER.filter((k) => keys.has(k))
}

/** The dash sizes a product is made in: its own size, one per end, or the size written in a nipple's size text. */
function sizeKeysOf(size: string, dash: number | null, ends: Summary['ends']): number[] {
  if (dash !== null) return [dash]
  if (ends) return [...new Set([dashOf(ends.t1.sizeIn), dashOf(ends.t2.sizeIn)])]
  const inches = parseInch(size)
  return inches ? [dashOf(inches)] : []
}

type End = NonNullable<Summary['ends']>['t1']

function fromRow(r: RawRow): Summary {
    const end = (e: RawEnd): End => ({ size: e[0], sizeIn: e[1], code: e[2] as EndCode })
  const ends = r[8] && r[9] ? { t1: end(r[8]), t2: end(r[9]) } : null
  const endCodes: EndCode[] = ends ? [ends.t1.code, ends.t2.code] : []
  // the data file holds the nominal size in inches; the site works with the dash number (1/4" is 4)
  const dashSize = r[4] === null ? null : dashOf(r[4])
  return {
    id: r[0],
    partNumber: r[1],
    family: FAMILY_NAME[r[2]] ?? r[2],
    familySlug: r[2],
    size: r[3],
    dashSize,
    psi: r[5],
    bar: r[6],
    threadOrType: r[7],
    ends,
    materials: r[10],
    confirmed: r[11] === 'nrb',
    hasModel: r[12] === 1,
    draft: r[13] === 1,
    dims: { F: r[14], L: r[15], OD: r[16], ID: r[17] },
    sizeKeys: sizeKeysOf(r[3], dashSize, ends),
    threadKeys: threadKeysOf(r[7], endCodes),
    endCodes,
    source: r[18],
    thumb: r[19],
    profile: pairs((r as unknown as number[]).slice(20)),
  }
}

/** [x, h, x, h, ...] becomes [[x, h], ...] */
function pairs(flat: number[]): [number, number][] | null {
  if (flat.length < 4) return null
  const out: [number, number][] = []
  for (let i = 0; i + 1 < flat.length; i += 2) out.push([flat[i]!, flat[i + 1]!])
  return out
}

export const dataProvenance = { generatedFrom: raw.generatedFrom, status: raw.dataStatus }

/** Every product, in the order of the data file. */
export const products: Summary[] = raw.products.map(fromRow)

export const families: Family[] = raw.families.map((f) => ({
  slug: f.slug,
  name: f.name,
  description: f.description,
  count: products.filter((p) => p.familySlug === f.slug).length,
}))

export const familyBySlug = new Map(families.map((f) => [f.slug, f]))
const byIdMap = new Map(products.map((p) => [p.id, p]))
export const byId = (id: string): Summary | undefined => byIdMap.get(id.toLowerCase())

/** NRB writes NM and NF in part numbers; the data file carries NPTM and NPTF. */
export function shortCode(code: EndCode): string {
  return code === 'NPTM' ? 'NM' : code === 'NPTF' ? 'NF' : code
}

/** Size as the buyer reads it: both ends for adaptors and connectors, the nominal size otherwise. */
export function displaySize(p: Summary): string {
  if (p.ends) return `${p.ends.t1.size}" ${shortCode(p.ends.t1.code)} × ${p.ends.t2.size}" ${shortCode(p.ends.t2.code)}`
  return p.size
}

/** Series for component matching: by thread for the components themselves, by pressure rating for everything else. */
export function seriesOf(p: Summary): '6K' | '20K' {
  const t = p.threadOrType ?? ''
  if (['jic-nut', 'jic-insert', 'ferrule-collar'].includes(p.familySlug)) {
    return t.includes('UNF') || t === 'Smooth Bore' ? '6K' : '20K'
  }
  return p.psi <= 6000 ? '6K' : '20K'
}

export interface PartGroup {
  title: string
  items: Summary[]
}

export interface Compatibility {
  /** Components that assemble with this product. */
  groups: PartGroup[]
  /** Plain statements where the range has no matching part, so a gap becomes an enquiry. */
  gaps: string[]
  /** Ends of other products that screw into this product's ends. */
  mates: PartGroup[]
}

const withFamily = (slug: string) => products.filter((p) => p.familySlug === slug)

/** The nut, insert, ferrule and tube end that assemble at one dash size in one series. */
export function componentsAt(dash: number, series: '6K' | '20K') {
  const thread = series === '6K' ? 'UNF' : 'BSPP'
  return {
    nut: withFamily('jic-nut').find((p) => p.dashSize === dash && (p.threadOrType ?? '').includes(thread)),
    insert: withFamily('jic-insert').find((p) => p.dashSize === dash && (p.threadOrType ?? '').includes(thread)),
    ferrule: withFamily('ferrule-collar').find((p) => p.dashSize === dash && p.threadOrType === (series === '6K' ? 'Smooth Bore' : 'Grooved')),
    tubeEnd: withFamily('steel-tube-end').find((p) => p.dashSize === dash),
  }
}

const counterpart: Record<string, EndCode> = { MP: 'MPM', MPM: 'MP', HP: 'HPM', HPM: 'HP', NPTF: 'NPTM', NPTM: 'NPTF' }

const padDash = (dash: number) => String(dash).padStart(2, '0')

export function compatibility(p: Summary): Compatibility {
  const result: Compatibility = { groups: [], gaps: [], mates: [] }
  if (p.familySlug === 'pipe-nipple') {
    result.gaps.push('Pipe nipples are ordered by length. State the length you need in the enquiry and NRB will confirm it.')
    return result
  }
  if (p.dashSize !== null) {
    const series = seriesOf(p)
    const c = componentsAt(p.dashSize, series)
    const roles: [string, Summary | undefined][] = [
      ['Nut', c.nut],
      ['Insert', c.insert],
      [series === '6K' ? 'Ferrule, smooth bore' : 'Ferrule, grooved', c.ferrule],
      ['Steel tube end', c.tubeEnd],
    ]
    for (const [title, item] of roles) if (item && item.id !== p.id) result.groups.push({ title, items: [item] })
    if (!c.nut && !c.insert) result.gaps.push(`No nut or insert is listed for size -${padDash(p.dashSize)} in the ${series} series. Ask NRB what assembles with this part.`)
    return result
  }
  if (p.ends) {
    const ends: [string, End][] = [
      ['End 1', p.ends.t1],
      ['End 2', p.ends.t2],
    ]
    for (const [label, e] of ends) {
      const dash = dashOf(e.sizeIn)
      if (e.code === 'MP') {
        const c = componentsAt(dash, '20K')
        const items = [c.nut, c.insert, c.ferrule].filter((x): x is Summary => Boolean(x))
        if (items.length) result.groups.push({ title: `${label}, ${e.size}" MP: assembles with`, items })
        // the grooved ferrules stop one size below the nuts: say so where the range has none
        if (c.nut && !c.ferrule) result.gaps.push(`No grooved ferrule is listed for the ${e.size}" end (size -${padDash(dash)}) in the 20K series. Ask NRB what assembles with this end.`)
        if (!items.length) result.gaps.push(`No nut, insert or ferrule is listed for the ${e.size}" medium-pressure end (size -${padDash(dash)}). Ask NRB what assembles with this end.`)
      } else if (e.code === 'HP') {
        result.gaps.push(`The ${e.size}" high-pressure end needs its own nut and insert. Ask NRB which ones assemble with it.`)
      }
      const opposite = counterpart[e.code]
      const mates = products.filter(
        (x) => x.ends && x.id !== p.id && [x.ends.t1, x.ends.t2].some((xe) => xe.code === opposite && xe.sizeIn === e.sizeIn),
      )
      if (opposite && mates.length) {
        result.mates.push({ title: `${label}, ${e.size}" ${shortCode(e.code)}, ${e.code.endsWith('M') ? 'threads into' : 'takes'}`, items: mates })
      }
    }
  }
  return result
}

/** The outline from the silhouette carried in the light index, for drawing before the full record arrives. */
export function outlineFromSummary(p: Summary): Outline | null {
  const profile = p.profile
  if (!profile) return null
  return { length: profile[profile.length - 1]![0], acrossCorners: Math.max(...profile.map((x) => x[1])) * 2, profile, leftFace: [], rightFace: [] }
}

export const compareProducts = (a: Summary, b: Summary): number =>
  a.familySlug.localeCompare(b.familySlug) || a.partNumber.localeCompare(b.partNumber, 'en', { numeric: true })

/** Inches of a dimension as shown for the product, or null when the data has no value. */
export function dimIn(p: Summary, key: keyof Summary['dims']): number | null {
  const text = p.dims[key]
  return text ? (parseInch(text) ?? null) : null
}
