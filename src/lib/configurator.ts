/**
 * The logic of the guided configurator: which choices exist at each step, and which combination they give.
 * Every option comes from the data: a combination is offered only when a product has it.
 */
import { dashOf, parseInch } from './base'
import { products, shortCode } from './products'
import type { Family, Summary } from './types'

export type ChoiceKind = 'ends' | 'size-thread' | 'size-pressure'

export function choiceKind(slug: string): ChoiceKind {
  if (['adaptor', 'male-connector', 'female-connector'].includes(slug)) return 'ends'
  if (slug === 'pipe-nipple') return 'size-pressure'
  return 'size-thread'
}

/** The two characteristics that define a configuration inside a family. */
function facets(p: Summary, kind: ChoiceKind): [string, string] {
  if (kind === 'ends' && p.ends) return [`${dashOf(p.ends.t1.sizeIn)}${shortCode(p.ends.t1.code)}`, `${dashOf(p.ends.t2.sizeIn)}${shortCode(p.ends.t2.code)}`]
  if (kind === 'size-pressure') return [String(dashOf(parseInch(p.size) || 0)), String(p.psi)]
  return [String(p.dashSize), p.threadOrType ?? 'standard']
}

export function facetLabel(kind: ChoiceKind, step: 'a' | 'b'): string {
  if (kind === 'ends') return step === 'a' ? 'End 1' : 'End 2'
  if (kind === 'size-pressure') return step === 'a' ? 'Size' : 'Pressure rating'
  return step === 'a' ? 'Size' : 'Thread'
}

/** Turns a facet value into what the visitor reads. */
const sizeText = (dash: number) => SIZE_TEXT[dash] ?? `${dash / 16}"`

export function valueLabel(kind: ChoiceKind, step: 'a' | 'b', value: string): string {
  if (kind === 'ends') {
    const m = /^(\d+)([A-Z]+)$/.exec(value)
    return m ? `${sizeText(Number(m[1]))} ${m[2]}` : value
  }
  if (step === 'a') return `${sizeText(Number(value))}  (−${value.padStart(2, '0')})`
  if (kind === 'size-pressure') return `Up to ${Number(value) / 1000}K psi`
  return value === 'standard' ? 'Standard' : value
}

const SIZE_TEXT: Record<number, string> = { 2: '1/8"', 4: '1/4"', 5: '5/16"', 6: '3/8"', 8: '1/2"', 9: '9/16"', 10: '5/8"', 12: '3/4"', 16: '1"', 20: '1 1/4"', 24: '1 1/2"', 32: '2"' }

export interface Choice {
  value: string
  label: string
  /** Products that have this value and satisfy the choices already made. */
  count: number
  available: boolean
}

export const familyProducts = (slug: string) => products.filter((p) => p.familySlug === slug)

/** Every value a facet takes in a family, with the number of products it leaves after the earlier choice. */
export function choices(slug: string, kind: ChoiceKind, step: 'a' | 'b', fixed: string | null): Choice[] {
  const list = familyProducts(slug)
  const map = new Map<string, Summary[]>()
  for (const p of list) {
    const value = facets(p, kind)[step === 'a' ? 0 : 1]
    const bucket = map.get(value) ?? []
    bucket.push(p)
    map.set(value, bucket)
  }
  const out: Choice[] = []
  for (const [value, bucket] of map) {
    const count = fixed === null ? bucket.length : bucket.filter((p) => facets(p, kind)[step === 'a' ? 1 : 0] === fixed).length
    out.push({ value, label: valueLabel(kind, step, value), count, available: count > 0 })
  }
  // what is in range comes first; within each group the smaller size, then the code
  return out.sort((x, y) => Number(y.available) - Number(x.available) || x.value.localeCompare(y.value, 'en', { numeric: true }))
}

/** The products that match the choices made so far. */
export function match(slug: string, kind: ChoiceKind, a: string | null, b: string | null): Summary[] {
  return familyProducts(slug).filter((p) => {
    const [fa, fb] = facets(p, kind)
    return (a === null || fa === a) && (b === null || fb === b)
  })
}

/** Plain description of a combination, used for the in-range statement and for a custom request. */
export function describe(kind: ChoiceKind, family: Family, a: string | null, b: string | null): string {
  const parts: string[] = []
  if (a) parts.push(kind === 'ends' ? `${facetLabel(kind, 'a')} ${valueLabel(kind, 'a', a)}` : valueLabel(kind, 'a', a).replace(/\s+/g, ' '))
  if (b) parts.push(kind === 'ends' ? `${facetLabel(kind, 'b')} ${valueLabel(kind, 'b', b)}` : valueLabel(kind, 'b', b))
  return `${family.name}: ${parts.join(' to ') || 'no choice yet'}`
}

export function specOf(kind: ChoiceKind, a: string | null, b: string | null): string {
  const clean = (s: string) => s.replace(/\s+\(−\d+\)/, '').replace(/\s+/g, ' ')
  return [a && clean(valueLabel(kind, 'a', a)), b && clean(valueLabel(kind, 'b', b))].filter(Boolean).join(' × ')
}

/** Why a choice is missing, in one sentence. */
export function whyNot(kind: ChoiceKind, family: Family, chosen: string, step: 'a' | 'b', fixed: string | null): string {
  const fixedText = fixed ? valueLabel(kind, step === 'a' ? 'b' : 'a', fixed).replace(/\s+\(−\d+\)/, '') : ''
  const chosenText = valueLabel(kind, step, chosen).replace(/\s+\(−\d+\)/, '')
  const what = kind === 'ends' ? `with ${fixedText}` : `in ${fixedText}`
  return `${family.name} is not made ${what} and ${chosenText}. Ask NRB: it may be available as a special.`
}
