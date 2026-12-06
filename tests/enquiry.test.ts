import { describe, expect, it } from 'vitest'
import { buildEnquiry, decodeLines, encodeLines, lineFromProduct, mailtoUrl, type ContactFields, type RequestLine, whatsappUrl } from '../src/lib/enquiry'
import { byId, products } from '../src/lib/products'

const product = byId('adpt-4mp-6mpm')!

describe('lineFromProduct', () => {
  it('carries the product, its size and the quantity', () => {
    expect(lineFromProduct(product, 'SS316L', 25)).toEqual({
      key: 'adpt-4mp-6mpm|SS316L',
      productId: 'adpt-4mp-6mpm',
      partNumber: 'ADPT 4MP-6MPM',
      family: 'Adaptor',
      spec: '1/4" MP × 3/8" MPM',
      material: 'SS316L',
      qty: 25,
      custom: false,
    })
  })

  it('defaults to any material and a quantity of one', () => {
    expect(lineFromProduct(product)).toMatchObject({ material: '', qty: 1, key: 'adpt-4mp-6mpm|' })
  })
})

describe('buildEnquiry', () => {
  const contact: ContactFields = { name: '  Asha Rao ', company: 'Acme Pumps', country: 'India', message: 'Needed by March.' }
  const lines = [lineFromProduct(product, 'SS316L', 25), lineFromProduct(byId('nut-04-unf')!, '', 100)]

  it('writes one line per product with its size, material and quantity', () => {
    const { body } = buildEnquiry(lines, contact, 'https://example.com/request/', 'NRB HYDRAULICS')
    const text = body.split('\n')
    expect(text[2]).toBe('1. ADPT 4MP-6MPM — 1/4" MP × 3/8" MPM — Adaptor — SS316L — qty 25')
    expect(text[3]).toBe('2. NUT-04-UNF — 1/4" — JIC Nut — material: any — qty 100')
  })

  it('carries the sender, the message and where the enquiry came from', () => {
    const { body } = buildEnquiry(lines, contact, 'https://example.com/request/', 'NRB HYDRAULICS')
    expect(body).toContain('Name: Asha Rao')
    expect(body).toContain('Company: Acme Pumps')
    expect(body).toContain('Country: India')
    expect(body).toContain('Message: Needed by March.')
    expect(body).toContain('Source: https://example.com/request/')
    expect(body).toContain('Please quote price, availability and delivery.')
    expect(body).toContain('ENQUIRY — NRB HYDRAULICS product catalogue')
  })

  it('says when a detail was not given', () => {
    const { body } = buildEnquiry(lines, { name: '', company: '', country: '', message: '' }, 'https://example.com/', 'NRB')
    expect(body).toContain('Name: not given')
    expect(body).toContain('Company: not given')
    expect(body).toContain('Country: not given')
    expect(body).toContain('Message: none')
  })

  it('counts the items in the subject, singular and plural', () => {
    expect(buildEnquiry(lines.slice(0, 1), contact, 'u', 'NRB').subject).toBe('Product enquiry from the NRB catalogue (1 item)')
    expect(buildEnquiry(lines, contact, 'u', 'NRB').subject).toBe('Product enquiry from the NRB catalogue (2 items)')
  })

  it('marks a custom line so NRB sees it is not from the standard range', () => {
    const custom: RequestLine = { key: 'custom-1', productId: null, partNumber: 'ADPT 4HP-4MPM', family: 'Adaptor', spec: '1/4" HP × 1/4" MPM — note: 500 off', material: '', qty: 500, custom: true }
    const { body } = buildEnquiry([custom], contact, 'u', 'NRB')
    expect(body.split('\n')[2]).toBe('1. Custom request: ADPT 4HP-4MPM — 1/4" HP × 1/4" MPM — note: 500 off — Adaptor — material: any — qty 500')
  })
})

describe('the enquiry links', () => {
  const { subject, body } = buildEnquiry([lineFromProduct(product, 'SS316L', 25)], { name: 'A', company: '', country: '', message: '' }, 'https://example.com/', 'NRB')

  it('puts the subject and the body into a mailto link with CRLF line breaks', () => {
    const url = mailtoUrl('sales@example.com', subject, body)
    expect(url.startsWith('mailto:sales@example.com?subject=')).toBe(true)
    expect(decodeURIComponent(url.split('&body=')[1]!)).toBe(body.replace(/\n/g, '\r\n'))
  })

  it('puts the body into a WhatsApp link with plain newlines', () => {
    const url = whatsappUrl('919320430030', body)
    expect(url.startsWith('https://wa.me/919320430030?text=')).toBe(true)
    expect(decodeURIComponent(url.split('?text=')[1]!)).toBe(body)
  })

  it('is plain ASCII with no spaces or quotes, so it works as a link in any browser', () => {
    for (const url of [mailtoUrl('sales@example.com', subject, body), whatsappUrl('919320430030', body)]) {
      expect(url).toMatch(/^[\x21-\x7e]+$/)
      expect(url).not.toContain(' ')
    }
  })
})

describe('a request list carried in a link', () => {
  const lines = [lineFromProduct(product, 'SS316L', 25), lineFromProduct(byId('p-nipp-6mp-l-up-to-20k')!, '', 3)]

  it('survives the round trip', () => {
    expect(decodeLines(encodeLines(lines), byId)).toEqual(lines)
  })

  it('handles part numbers with spaces, dots and quotes', () => {
    const encoded = encodeLines(lines)
    // every comma in the link separates two lines: none is left inside a field
    for (const line of encoded.split(',')) expect(line).not.toMatch(/[\s",]/)
    expect(decodeLines(encoded, byId)[1]!.partNumber).toBe('P.NIPP-6MP-L"')
  })

  it('keeps a custom line whose note contains commas', () => {
    const withComma: RequestLine = { key: 'custom-1', productId: null, partNumber: 'ADPT 4HP-4MPM', family: 'Adaptor', spec: '1/4" HP, special run, 500 off', material: '', qty: 500, custom: true }
    expect(decodeLines(encodeLines([withComma]), byId)).toEqual([{ ...withComma, key: 'custom-0' }])
  })

  it('keeps a custom line with its note', () => {
    const custom: RequestLine = { key: 'custom-1', productId: null, partNumber: 'ADPT 4HP-4MPM', family: 'Adaptor', spec: '1/4" HP × 1/4" MPM — note: 500 off', material: 'Brass', qty: 500, custom: true }
    const out = decodeLines(encodeLines([custom]), byId)
    expect(out).toEqual([{ ...custom, key: 'custom-0' }])
  })

  it('drops products the range no longer holds and malformed entries', () => {
    expect(decodeLines('no-such-product~SS316L~5', byId)).toEqual([])
    expect(decodeLines('adpt-4mp-6mpm~SS316L', byId)).toEqual([])
    expect(decodeLines('garbage', byId)).toEqual([])
    expect(decodeLines(null, byId)).toEqual([])
    expect(decodeLines('', byId)).toEqual([])
  })

  it('drops a material the product is not made in', () => {
    expect(decodeLines(encodeLines([lineFromProduct(product, 'Titanium', 2)]), byId)[0]!.material).toBe('')
  })

  it('keeps the quantity between 1 and 99,999', () => {
    const clamped = decodeLines('adpt-4mp-6mpm~~0', byId)[0]!
    expect(clamped.qty).toBe(1)
    expect(decodeLines('adpt-4mp-6mpm~~999999', byId)[0]!.qty).toBe(99999)
    expect(decodeLines('adpt-4mp-6mpm~~-5', byId)[0]!.qty).toBe(1)
  })

  it('round-trips every product in the catalogue', () => {
    const all = products.map((p) => lineFromProduct(p, p.materials[0], 7))
    expect(decodeLines(encodeLines(all), byId)).toEqual(all)
  })
})
