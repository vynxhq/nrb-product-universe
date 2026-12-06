import type { Summary } from './types'
import { displaySize } from './products'

/** One line of a request. Catalogue lines point at a product; custom lines are combinations the range does not hold. */
export interface RequestLine {
  key: string
  productId: string | null
  /** Part number as printed, or a description for a custom line. */
  partNumber: string
  family: string
  /** Size and ends, e.g. 1/4" MP × 3/8" MPM. */
  spec: string
  /** Chosen material, or an empty string for "any". */
  material: string
  qty: number
  custom: boolean
}

export interface ContactFields {
  name: string
  company: string
  country: string
  message: string
}

export const EMPTY_CONTACT: ContactFields = { name: '', company: '', country: '', message: '' }

export function lineFromProduct(p: Summary, material = '', qty = 1): RequestLine {
  return { key: `${p.id}|${material}`, productId: p.id, partNumber: p.partNumber, family: p.family, spec: displaySize(p), material, qty, custom: false }
}

function lineText(line: RequestLine, index: number): string {
  const parts = [`${index + 1}. ${line.custom ? 'Custom request: ' : ''}${line.partNumber}`, line.spec]
  if (line.family && line.family !== line.partNumber) parts.push(line.family)
  parts.push(line.material || 'material: any', `qty ${line.qty}`)
  return parts.join(' — ')
}

/** The complete request as plain text. The same text goes to email and WhatsApp and is shown on screen. */
export function buildEnquiry(lines: RequestLine[], contact: ContactFields, sourceUrl: string, brand: string): { subject: string; body: string } {
  const subject = `Product enquiry from the ${brand} catalogue (${lines.length} ${lines.length === 1 ? 'item' : 'items'})`
  const who = [
    `Name: ${contact.name.trim() || 'not given'}`,
    `Company: ${contact.company.trim() || 'not given'}`,
    `Country: ${contact.country.trim() || 'not given'}`,
  ]
  const body = [
    `ENQUIRY — ${brand} product catalogue`,
    '',
    ...lines.map(lineText),
    '',
    ...who,
    `Message: ${contact.message.trim() || 'none'}`,
    '',
    'Please quote price, availability and delivery.',
    `Source: ${sourceUrl}`,
  ].join('\n')
  return { subject, body }
}

/** mailto with a CRLF line break per line, as mail clients expect. */
export function mailtoUrl(email: string, subject: string, body: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`
}

export function whatsappUrl(number: string, body: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(body.replace(/\n {0,2}/g, '\n'))}`
}

// ---------- a request list carried in a link, so a QR code can move it to a phone ----------

const SEP = '~'

export function encodeLines(lines: RequestLine[]): string {
  return lines
    .map((l) => {
      const fields = l.custom ? ['c', l.partNumber, l.family, l.spec, l.material, l.qty] : [l.productId ?? '', l.material, l.qty]
      // a comma separates lines, so a comma inside a field must be encoded
      return fields.map((f) => encodeURIComponent(String(f)).replaceAll(',', '%2C')).join(SEP)
    })
    .join(',')
}

/** Rebuilds a list from a shared link. Unknown products are dropped: the range may have changed since the link was made. */
export function decodeLines(value: string | null, lookup: (id: string) => Summary | undefined): RequestLine[] {
  if (!value) return []
  const out: RequestLine[] = []
  for (const raw of value.split(',')) {
    const f = raw.split(SEP).map((s) => decodeURIComponent(s))
    const qty = Math.max(1, Math.min(99999, Math.round(Number(f.at(-1))) || 1))
    if (f[0] === 'c' && f.length === 6) {
      out.push({ key: `custom-${out.length}`, productId: null, partNumber: f[1]!, family: f[2]!, spec: f[3]!, material: f[4]!, qty, custom: true })
      continue
    }
    if (f.length !== 3) continue
    const p = lookup(f[0]!)
    if (!p) continue
    const material = p.materials.includes(f[1]!) ? f[1]! : ''
    out.push({ key: `${p.id}|${material}`, productId: p.id, partNumber: p.partNumber, family: p.family, spec: displaySize(p), material, qty, custom: false })
  }
  return out
}
