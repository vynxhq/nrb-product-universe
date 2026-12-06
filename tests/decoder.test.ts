import { describe, expect, it } from 'vitest'
import { dashLabel, decodePartNumber, normalisePartNumber } from '../src/lib/decoder'
import { products } from '../src/lib/products'

describe('normalisePartNumber', () => {
  it('removes what people type differently: case, spaces, quotes, dots and dashes', () => {
    expect(normalisePartNumber('adpt9nf16hpm')).toBe(normalisePartNumber('ADPT 9NF-16HPM'))
    expect(normalisePartNumber('p.nipp-6mp-l"')).toBe(normalisePartNumber('PNIPP6MPL'))
    expect(normalisePartNumber('nut 04 unf')).toBe(normalisePartNumber('NUT-04-UNF'))
  })

  it('drops leading zeros in size codes so 04 and 4 are the same size', () => {
    expect(normalisePartNumber('NUT-04-UNF')).toBe(normalisePartNumber('NUT-4-UNF'))
  })
})

describe('decodePartNumber: a number in the range', () => {
  const r = decodePartNumber('ADPT 9NF-16HPM')

  it('recognises the item code', () => {
    expect(r.recognised).toBe(true)
    expect(r.item?.name).toBe('Adaptor')
  })

  it('explains each segment', () => {
    expect(r.segments.map((s) => [s.raw, s.kind])).toEqual([
      ['ADPT', 'item'],
      ['9', 'size'],
      ['NF', 'connection'],
      ['16', 'size'],
      ['HPM', 'connection'],
    ])
  })

  it('reads the sizes and the connection codes', () => {
    expect(r.sizes).toEqual([9, 16])
    expect(r.connections).toEqual(['NPTF', 'HPM'])
  })

  it('reads as one sentence', () => {
    expect(r.sentence).toBe('Adaptor, 9/16" NPT female end to 1" high-pressure male end')
  })

  it('finds the product itself', () => {
    expect(r.exact.map((p) => p.id)).toEqual(['adpt-9nf-16hpm'])
    expect(r.near).toEqual([])
  })
})

describe('decodePartNumber: tolerance', () => {
  const reference = decodePartNumber('ADPT 9NF-16HPM')

  it('reads the same number however it is typed', () => {
    for (const typed of ['adpt9nf16hpm', 'adpt 9nf-16hpm', 'Adpt 9NF 16HPM', '  ADPT   9NF-16HPM  ']) {
      expect(decodePartNumber(typed).exact.map((p) => p.id)).toEqual(reference.exact.map((p) => p.id))
    }
  })

  it('explains every segment of a number typed without its spaces and dashes', () => {
    const r = decodePartNumber('adpt9nf16hpm')
    expect(r.recognised).toBe(true)
    expect(r.item?.name).toBe('Adaptor')
    expect(r.segments.map((s) => s.raw)).toEqual(['ADPT', '9', 'NF', '16', 'HPM'])
    expect(r.sentence).toBe(reference.sentence)
    expect(r.sizes).toEqual([9, 16])
  })

  it('reads the nipple number with its dot and its length mark', () => {
    const r = decodePartNumber('P.NIPP-6MP-L"')
    expect(r.recognised).toBe(true)
    expect(r.item?.name).toBe('Pipe nipple')
    expect(r.connections).toEqual(['MP'])
    expect(r.segments.at(-1)?.kind).toBe('length')
    expect(r.sentence).toBe('Pipe nipple, 3/8" medium-pressure female thread, length as specified')
  })

  it('prefers MALE INSERT over INSERT', () => {
    expect(decodePartNumber('MALE INSERT-10-BSP').item?.name).toBe('Male insert')
    expect(decodePartNumber('INSERT-08-BSPP').item?.name).toBe('Insert')
  })

  it('reads a bend angle', () => {
    const r = decodePartNumber('BEND-45-04')
    expect(r.sentence).toBe('Bend, 45° bend')
  })

  it('reads a thread series after a size', () => {
    const r = decodePartNumber('NUT-04-UNF')
    expect(r.sentence).toBe('Nut, size 1/4" (size -04) UNF thread')
  })

  it('maps NM and NF to NPT male and female', () => {
    const r = decodePartNumber('MC 4MP-2NM')
    expect(r.connections).toEqual(['MP', 'NPTM'])
  })
})

describe('decodePartNumber: not in the range', () => {
  it('says so when no item code is present', () => {
    const r = decodePartNumber('XYZ-99')
    expect(r.recognised).toBe(false)
    expect(r.item).toBeNull()
    expect(r.sentence).toBeNull()
  })

  it('says so when part of the number is not an NRB code', () => {
    const r = decodePartNumber('ADPT 4MP-9QQ')
    expect(r.recognised).toBe(false)
    expect(r.segments.some((s) => s.kind === 'unknown')).toBe(true)
  })

  it('offers the closest products for a combination NRB does not make', () => {
    const r = decodePartNumber('ADPT 2MP-4MPM')
    expect(r.recognised).toBe(true)
    expect(r.exact).toEqual([])
    expect(r.near.length).toBeGreaterThan(0)
    for (const p of r.near) expect(p.familySlug).toBe('adaptor')
  })

  it('is empty for no input', () => {
    expect(decodePartNumber('   ')).toMatchObject({ segments: [], item: null, exact: [], near: [], recognised: false })
  })
})

describe('the decoder against the whole catalogue', () => {
  it('finds a product for every part number written without spaces, case or dashes', () => {
    const missing = products.filter((p) => decodePartNumber(p.partNumber).exact.length === 0)
    expect(missing.map((p) => p.partNumber)).toEqual([])
  })

  it('reads every catalogue part number without an unknown segment', () => {
    const broken = products.filter((p) => !decodePartNumber(p.partNumber).recognised)
    expect(broken.map((p) => p.partNumber)).toEqual([])
  })

  it('reads both ends of every adaptor and connector', () => {
    const twoEnded = products.filter((p) => p.ends)
    expect(twoEnded.length).toBeGreaterThan(180)
    for (const p of twoEnded) {
      expect(decodePartNumber(p.partNumber).sizes, p.partNumber).toEqual([p.ends!.t1.sizeIn, p.ends!.t2.sizeIn].map((n) => Math.round(n * 16)))
    }
  })

  it('keeps a size code of every dash number that exists', () => {
    expect(dashLabel(4)).toBe('-04')
    expect(dashLabel(16)).toBe('-16')
  })
})
