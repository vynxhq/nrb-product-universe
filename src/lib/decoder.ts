/**
 * Part-number decoder. Explains each segment of a part number using NRB's coding legend,
 * then checks the number against the range. Tolerant of case, spacing, quotes and dashes.
 */
import { CONNECTION_CODES, ITEM_CODES, SERIES_CODES, SIZE_CODES } from './legend'
import type { Summary } from './types'
import { products } from './products'

export type SegmentKind = 'item' | 'size' | 'connection' | 'series' | 'angle' | 'length' | 'unknown'

export interface Segment {
  raw: string
  kind: SegmentKind
  /** What the segment is, e.g. "Size code". */
  label: string
  /** What it means, e.g. "1/4\" (size -04)". */
  detail: string
}

export interface DecodeResult {
  input: string
  segments: Segment[]
  item: (typeof ITEM_CODES)[number] | null
  sizes: number[]
  connections: string[]
  /** One sentence reading the whole number, or null when the number could not be read. */
  sentence: string | null
  recognised: boolean
  /** The product with exactly this part number, when there is one. */
  exact: Summary[]
  /** Products that share the decoded size and connection codes. */
  near: Summary[]
}

/** One search key for part numbers: upper case, no spaces, quotes, dots or dashes, no leading zeros in size codes. */
export function normalisePartNumber(text: string): string {
  return text
    .toUpperCase()
    .replace(/[“”„]/g, '"')
    .replace(/[^A-Z0-9/]/g, '')
    .replace(/(^|[^0-9])0+(\d)/g, '$1$2')
}

const CONNECTION_ALIASES: Record<string, string> = { NM: 'NPTM', NF: 'NPTF', NPTM: 'NPTM', NPTF: 'NPTF', MP: 'MP', HP: 'HP', MPM: 'MPM', HPM: 'HPM' }
const SERIES_SET = new Set(Object.keys(SERIES_CODES))
const ANGLES: Record<string, string> = { '90': '90° bend', '45': '45° bend' }

function tokenize(input: string): string[] {
  let s = input.trim().toUpperCase().replace(/[“”„]/g, '"')
  s = s.replace(/\s+"/g, '"').replace(/P\.\s*NIPP/g, 'P.NIPP').replace(/DASH-(\d+)/g, 'DASH $1')
  s = s.replace(/([A-Z"\d])-([A-Z\d])/g, '$1 $2').replace(/(\d[A-Z]{1,3})-(?=\d)/g, '$1 ')
  const out: string[] = []
  const parts = s.split(/\s+/).filter(Boolean)
  for (let i = 0; i < parts.length; i++) {
    if (parts[i] === 'MALE' && parts[i + 1] === 'INSERT') {
      out.push('MALE INSERT')
      i++
    } else out.push(parts[i]!)
  }
  return out
}

function connectionSegment(code: string, raw: string): Segment {
  return { raw, kind: 'connection', label: 'Connection code', detail: CONNECTION_CODES[code]!.long }
}

function decodeTokens(tokens: string[], input: string): DecodeResult {
  const segments: Segment[] = []
  let item: DecodeResult['item'] = null
  let angle: string | null = null
  let lengthSuffix = false
  const sizes: number[] = []
  const connections: string[] = []
  const series: string[] = []
  let unknown = 0

  for (const token of tokens) {
    if (token === 'DASH') {
      segments.push({ raw: token, kind: 'series', label: 'Dash size', detail: 'The next number is the size in sixteenths of an inch' })
      continue
    }
    if (token === 'L"') {
      lengthSuffix = true
      segments.push({ raw: token, kind: 'length', label: 'Length', detail: 'Length is not part of the number: you specify it when ordering' })
      continue
    }
    const itemHit = ITEM_CODES.find((c) => c.code === token)
    if (itemHit) {
      item = itemHit
      segments.push({ raw: token, kind: 'item', label: 'Item code', detail: `${itemHit.name}: ${itemHit.what}` })
      continue
    }
    const joined = /^(DASH)?(\d{1,2})(MPM|HPM|NPTM|NPTF|MP|HP|NM|NF)?$/.exec(token)
    if (joined && !joined[1]) {
      const number = Number(joined[2])
      const suffix = joined[3]
      if (SIZE_CODES[number] !== undefined) {
        sizes.push(number)
        segments.push({ raw: joined[2]!, kind: 'size', label: 'Size code', detail: `${SIZE_CODES[number]} (size -${String(number).padStart(2, '0')})` })
        if (suffix) {
          const code = CONNECTION_ALIASES[suffix]!
          connections.push(code)
          segments.push(connectionSegment(code, suffix))
        }
        continue
      }
      if (item?.code === 'BEND' && ANGLES[String(number)]) {
        angle = String(number)
        segments.push({ raw: token, kind: 'angle', label: 'Bend angle', detail: ANGLES[String(number)]! })
        continue
      }
    }
    if (CONNECTION_ALIASES[token]) {
      connections.push(CONNECTION_ALIASES[token]!)
      segments.push(connectionSegment(CONNECTION_ALIASES[token]!, token))
      continue
    }
    if (SERIES_SET.has(token)) {
      series.push(token)
      segments.push({ raw: token, kind: 'series', label: 'Thread series', detail: SERIES_CODES[token]!.long })
      continue
    }
    unknown++
    segments.push({ raw: token, kind: 'unknown', label: 'Not recognised', detail: 'This is not one of NRB\'s codes' })
  }

  let sentence: string | null = null
  if (item) {
    const name = item.name
    if (connections.length === 2 && sizes.length === 2) {
      const a = `${SIZE_CODES[sizes[0]!]} ${CONNECTION_CODES[connections[0]!]!.short}`
      const b = `${SIZE_CODES[sizes[1]!]} ${CONNECTION_CODES[connections[1]!]!.short}`
      sentence = `${name}, ${a} end to ${b} end`
    } else if (connections.length === 1 && sizes.length >= 1) {
      sentence = `${name}, ${SIZE_CODES[sizes[0]!]} ${CONNECTION_CODES[connections[0]!]!.short} thread`
    } else if (angle) {
      sentence = `${name}, ${ANGLES[angle]}`
    } else if (sizes.length === 1) {
      const s = series[0] ? ` ${SERIES_CODES[series[0]!]!.short}` : ''
      sentence = `${name}, size ${SIZE_CODES[sizes[0]!]} (size -${String(sizes[0]).padStart(2, '0')})${s}`
    } else if (series.length) {
      sentence = `${name}, ${SERIES_CODES[series[0]!]!.long}`
    } else sentence = name
    if (lengthSuffix) sentence += ', length as specified'
  }

  const key = normalisePartNumber(input)
  const exact = products.filter((p) => normalisePartNumber(p.partNumber) === key)
  const pool = item ? products.filter((p) => p.familySlug === item.familySlug || (item.code === 'BEND' && p.familySlug.endsWith('-bend'))) : products
  const near = exact.length
    ? []
    : pool
        .map((p) => {
          let score = 0
          for (const s of sizes) if (p.sizeKeys.includes(s)) score++
          for (const c of connections) if (p.endCodes.includes(c as never) || (c === 'NPTM' && p.threadOrType?.includes('NPT')) || (c === 'NPTF' && p.endCodes.includes('NPTF'))) score += 2
          for (const s of series) if ((p.threadOrType ?? '').includes(s)) score++
          return { p, score }
        })
        .filter((x) => x.score > 0 && (sizes.length === 0 || x.p.sizeKeys.some((k) => sizes.includes(k))))
        .sort((a, b) => b.score - a.score)
        .slice(0, 6)
        .map((x) => x.p)

  const recognised = Boolean(item) && unknown === 0
  return { input, segments, item, sizes, connections, sentence, recognised, exact, near }
}

export function decodePartNumber(input: string): DecodeResult {
  const tokens = tokenize(input)
  if (tokens.length === 0) {
    return { input, segments: [], item: null, sizes: [], connections: [], sentence: null, recognised: false, exact: [], near: [] }
  }
  const result = decodeTokens(tokens, input)
  // A number typed without its spaces or dashes (adpt9nf16hpm) is one unbroken token. When it is a product's
  // number all the same, read it again as the catalogue writes it, so every segment is explained.
  if (!result.item && result.exact.length) {
    const spaced = decodeTokens(tokenize(result.exact[0]!.partNumber), input)
    return { ...spaced, exact: result.exact }
  }
  return result
}

export const dashLabel = (dash: number) => `-${String(dash).padStart(2, '0')}`
