import { describe, expect, it } from 'vitest'
import { choiceKind, choices, describe as describeCombination, facetLabel, match, specOf, valueLabel, whyNot } from '../src/lib/configurator'
import { familyBySlug, products } from '../src/lib/products'

describe('choiceKind', () => {
  it('gives the two-ended families their ends, the nipple its pressure and everything else its thread', () => {
    expect(choiceKind('adaptor')).toBe('ends')
    expect(choiceKind('male-connector')).toBe('ends')
    expect(choiceKind('female-connector')).toBe('ends')
    expect(choiceKind('pipe-nipple')).toBe('size-pressure')
    expect(choiceKind('jic-nut')).toBe('size-thread')
    expect(choiceKind('90-degree-bend')).toBe('size-thread')
  })
})

describe('labels', () => {
  it('names the steps', () => {
    expect([facetLabel('ends', 'a'), facetLabel('ends', 'b')]).toEqual(['End 1', 'End 2'])
    expect([facetLabel('size-thread', 'a'), facetLabel('size-thread', 'b')]).toEqual(['Size', 'Thread'])
    expect([facetLabel('size-pressure', 'a'), facetLabel('size-pressure', 'b')]).toEqual(['Size', 'Pressure rating'])
  })

  it('turns a value into what the visitor reads', () => {
    expect(valueLabel('ends', 'a', '4MP')).toBe('1/4" MP')
    expect(valueLabel('ends', 'b', '16HPM')).toBe('1" HPM')
    expect(valueLabel('size-thread', 'a', '4')).toBe('1/4"  (−04)')
    expect(valueLabel('size-pressure', 'b', '20000')).toBe('Up to 20K psi')
    expect(valueLabel('size-thread', 'b', 'standard')).toBe('Standard')
  })
})

describe('choices', () => {
  it('offers only the ends that exist in the family', () => {
    const list = choices('adaptor', 'ends', 'a', null)
    expect(list.length).toBe(new Set(products.filter((p) => p.familySlug === 'adaptor').map((p) => `${p.ends!.t1.sizeIn}${p.ends!.t1.code}`)).size)
    expect(list.every((c) => c.available)).toBe(true)
  })

  it('marks an end as not in range when it is not made with the end already chosen', () => {
    const list = choices('adaptor', 'ends', 'b', '4MP')
    expect(list.find((c) => c.value === '6MPM')).toMatchObject({ available: true, count: 1 })
    const off = list.filter((c) => !c.available)
    expect(off.length).toBeGreaterThan(0)
  })

  it('gives a real count for every offered choice', () => {
    for (const c of choices('female-connector', 'ends', 'a', null)) {
      expect(c.count).toBe(match('female-connector', 'ends', c.value, null).length)
    }
  })

  it('offers the sizes of a dash-numbered family as dash numbers', () => {
    const nuts = products.filter((p) => p.familySlug === 'jic-nut')
    for (const nut of nuts) expect(nut.dashSize, nut.partNumber).not.toBeNull()
    const expected = [...new Set(nuts.map((p) => p.dashSize!))].sort((a, b) => a - b).map(String)
    expect(choices('jic-nut', 'size-thread', 'a', null).map((c) => c.value).sort((a, b) => Number(a) - Number(b))).toEqual(expected)
    expect(choices('jic-nut', 'size-thread', 'a', null).find((c) => c.value === '4')?.label).toBe('1/4"  (−04)')
  })

  it('offers the pressure ratings of the pipe nipples', () => {
    const list = choices('pipe-nipple', 'size-pressure', 'b', null)
    expect(list.map((c) => c.label)).toContain('Up to 20K psi')
  })

  it('sorts what is in range before what is not', () => {
    const list = choices('adaptor', 'ends', 'b', '4MP')
    expect(list.some((c) => !c.available)).toBe(true)
    // once a choice that is out of range appears, no choice in range follows it
    const firstOff = list.findIndex((c) => !c.available)
    expect(list.slice(0, firstOff).every((c) => c.available)).toBe(true)
    expect(list.slice(firstOff).every((c) => !c.available)).toBe(true)
  })
})

describe('match', () => {
  it('narrows to the one configuration with both ends chosen', () => {
    expect(match('adaptor', 'ends', '4MP', '6MPM').map((p) => p.partNumber)).toEqual(['ADPT 4MP-6MPM'])
  })

  it('returns nothing for a combination that is not made', () => {
    expect(match('adaptor', 'ends', '4HP', '4HPM')).toEqual([])
  })

  it('returns the whole family when nothing is chosen', () => {
    expect(match('adaptor', 'ends', null, null).length).toBe(90)
  })

  it('matches the nut by size and thread', () => {
    expect(match('jic-nut', 'size-thread', '4', '7/16"-20 UNF').map((p) => p.partNumber)).toEqual(['NUT-04-UNF'])
  })

  it('finds a configuration for every pair of ends the configurator offers as in range', () => {
    for (const slug of ['adaptor', 'male-connector', 'female-connector']) {
      for (const a of choices(slug, 'ends', 'a', null)) {
        for (const b of choices(slug, 'ends', 'b', a.value).filter((c) => c.available)) {
          expect(match(slug, 'ends', a.value, b.value).length, `${slug} ${a.value}-${b.value}`).toBeGreaterThan(0)
        }
      }
    }
  })
})

describe('describing a combination', () => {
  const adaptor = familyBySlug.get('adaptor')!

  it('reads both ends', () => {
    expect(describeCombination('ends', adaptor, '4MP', '6MPM')).toBe('Adaptor: End 1 1/4" MP to End 2 3/8" MPM')
  })

  it('reads one end or none', () => {
    expect(describeCombination('ends', adaptor, '4MP', null)).toBe('Adaptor: End 1 1/4" MP')
    expect(describeCombination('ends', adaptor, null, null)).toBe('Adaptor: no choice yet')
  })

  it('gives a short specification for a request line', () => {
    expect(specOf('ends', '4MP', '6MPM')).toBe('1/4" MP × 3/8" MPM')
    expect(specOf('size-thread', '4', '7/16"-20 UNF')).toBe('1/4" × 7/16"-20 UNF')
  })

  it('explains in one sentence why a choice is missing', () => {
    const text = whyNot('ends', adaptor, '4HPM', 'b', '4HP')
    expect(text).toContain('Adaptor')
    expect(text).toContain('not made')
    expect(text).toContain('1/4" HPM')
    expect(text).toContain('Ask NRB')
  })
})
