import { describe, expect, it } from 'vitest'
import { activeFilterCount, applyFilters, catalogueQuery, EMPTY_FILTERS, facetCounts, facetOptions, parseFilters, searchProducts, sortProducts, toSearchParams, type Filters } from '../src/lib/filters'
import { products } from '../src/lib/products'

const adaptors = products.filter((p) => p.familySlug === 'adaptor')

describe('the catalogue', () => {
  it('holds all 280 configurations in 11 families', () => {
    expect(products.length).toBe(280)
    expect(new Set(products.map((p) => p.familySlug)).size).toBe(11)
  })
})

describe('parseFilters and toSearchParams round-trip', () => {
  it('reads a filter link and writes the same one back', () => {
    const sp = new URLSearchParams('f=adaptor,male-connector&s=4,6&t=NPT&e=MPM&p=15000&m=SS316L&d=1&q=npt&sort=size')
    const filters = parseFilters(sp)
    expect(filters).toEqual({ f: ['adaptor', 'male-connector'], s: [4, 6], t: ['NPT'], e: ['MPM'], p: [15000], m: ['SS316L'], d: true, g: false })
    expect(toSearchParams({ ...filters, g: true }, 'npt', 'size').toString()).toBe(sp.toString().replace('&q=npt', '&g=1&q=npt'))
    expect(toSearchParams(filters, 'npt', 'size').toString()).toBe(sp.toString())
  })

  it('ignores values that are not numbers in the size and pressure facets', () => {
    expect(parseFilters(new URLSearchParams('s=4,x,6.5&p=abc,20000')).s).toEqual([4, 6.5])
    expect(parseFilters(new URLSearchParams('p=abc,20000')).p).toEqual([20000])
  })

  it('leaves empty values out, so a plain link stays short', () => {
    expect(toSearchParams(EMPTY_FILTERS).toString()).toBe('')
    expect(catalogueQuery({ f: ['adaptor'] })).toBe('/catalogue/?f=adaptor')
    expect(catalogueQuery({})).toBe('/catalogue/')
    expect(catalogueQuery({ s: [4] }, { q: 'NPT', u: undefined })).toBe('/catalogue/?s=4&q=NPT')
  })
})

describe('applyFilters', () => {
  const withFilters = (f: Partial<Filters>) => applyFilters(products, { ...EMPTY_FILTERS, ...f })

  it('returns everything with no filter', () => {
    expect(withFilters({}).length).toBe(280)
  })

  it('filters by family', () => {
    const out = withFilters({ f: ['adaptor'] })
    expect(out.length).toBe(90)
    expect(out.every((p) => p.familySlug === 'adaptor')).toBe(true)
  })

  it('filters by dash size across families, including the dash-numbered ones', () => {
    for (const p of withFilters({ s: [4] })) expect(p.sizeKeys).toContain(4)
    expect(withFilters({ s: [4] }).map((p) => p.partNumber)).toContain('NUT-04-UNF')
    expect(withFilters({ s: [16] }).map((p) => p.partNumber)).toContain('ADPT 16MP-12MPM')
  })

  it('filters by thread series', () => {
    const out = withFilters({ t: ['NPT'] })
    expect(out.length).toBeGreaterThan(0)
    expect(out.every((p) => p.threadKeys.includes('NPT'))).toBe(true)
  })

  it('filters by end connection code', () => {
    const out = withFilters({ e: ['HPM'] })
    expect(out.length).toBeGreaterThan(0)
    expect(out.every((p) => p.endCodes.includes('HPM'))).toBe(true)
  })

  it('filters by working pressure in psi', () => {
    expect(withFilters({ p: [20000] }).every((p) => p.psi === 20000)).toBe(true)
    expect(withFilters({ p: [20000] }).length).toBeGreaterThan(20)
  })

  it('filters by material', () => {
    expect(withFilters({ m: ['Brass'] }).every((p) => p.materials.includes('Brass'))).toBe(true)
    expect(withFilters({ m: ['Brass'] }).length).toBeGreaterThan(50)
  })

  it('narrows when filters are combined', () => {
    const out = withFilters({ f: ['adaptor'], e: ['MPM'], p: [20000] })
    expect(out.length).toBeGreaterThan(0)
    expect(out.length).toBeLessThan(adaptors.length)
    expect(out.length).toBeLessThan(withFilters({ f: ['adaptor'], e: ['MPM'] }).length)
    expect(out.every((p) => p.familySlug === 'adaptor' && p.endCodes.includes('MPM') && p.psi === 20000)).toBe(true)
  })

  it('gives an empty list, not an error, when filters cancel out', () => {
    expect(withFilters({ f: ['jic-nut'], p: [20000], t: ['NPT'] })).toEqual([])
  })
})

describe('facetCounts', () => {
  it('counts what each family would give under the current filters', () => {
    const counts = facetCounts(products, { ...EMPTY_FILTERS, e: ['MPM'] }, 'f')
    expect(counts.get('adaptor')).toBe(adaptors.filter((p) => p.endCodes.includes('MPM')).length)
    expect(counts.get('jic-nut') ?? 0).toBe(0)
  })

  it('ignores the facet it counts, so a selected facet still shows its alternatives', () => {
    const counts = facetCounts(products, { ...EMPTY_FILTERS, f: ['adaptor'] }, 'f')
    expect(counts.get('male-connector')).toBe(48)
  })

  it('counts the published-by-NRB switch as the number of products it would leave', () => {
    expect(facetCounts(products, EMPTY_FILTERS, 'd').get('1')).toBe(products.filter((p) => p.confirmed).length)
    expect(products.filter((p) => p.confirmed).length).toBe(198)
    // with the switch already on, the count does not collapse to everything
    expect(facetCounts(products, { ...EMPTY_FILTERS, d: true }, 'd').get('1')).toBe(198)
    expect(facetCounts(products, { ...EMPTY_FILTERS, f: ['jic-nut'] }, 'd').get('1')).toBe(products.filter((p) => p.confirmed && p.familySlug === 'jic-nut').length)
  })
})

describe('facetOptions', () => {
  it('builds every option from the data', () => {
    expect(facetOptions('f').map((o) => o.value)).toContain('adaptor')
    expect(facetOptions('s').map((o) => o.value).map(Number)).toEqual([2, 4, 5, 6, 8, 9, 10, 12, 16, 20, 24, 32])
    expect(facetOptions('p').map((o) => o.value).map(Number)).toEqual([...new Set(products.map((p) => p.psi))].sort((a, b) => b - a))
    expect(facetOptions('e').length).toBeGreaterThan(0)
  })

  it('labels a size with its fraction and its dash number', () => {
    expect(facetOptions('s').find((o) => o.value === '4')?.label).toBe('1/4"  (−04)')
    expect(facetOptions('s').find((o) => o.value === '9')?.label).toBe('9/16"  (−09)')
  })

  it('orders end codes the way the legend lists them', () => {
    expect(facetOptions('e').map((o) => o.value)).toEqual(['MP', 'HP', 'MPM', 'HPM', 'NPTM', 'NPTF'])
  })
})

describe('activeFilterCount', () => {
  it('counts one per chosen value and one for the switch', () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0)
    expect(activeFilterCount({ ...EMPTY_FILTERS, f: ['a', 'b'], s: [4], d: true })).toBe(4)
  })
})

describe('sortProducts', () => {
  it('orders by family then part number by default', () => {
    const out = sortProducts(products, 'family')
    expect(out.map((p) => p.id)).toEqual([...products].sort((a, b) => a.familySlug.localeCompare(b.familySlug) || a.partNumber.localeCompare(b.partNumber, 'en', { numeric: true })).map((p) => p.id))
  })

  it('puts the smallest size first and the highest pressure first', () => {
    const sizes = sortProducts(adaptors, 'size').map((p) => Math.min(...p.sizeKeys))
    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes)
    const psi = sortProducts(adaptors, 'pressure').map((p) => p.psi)
    expect([...psi].sort((a, b) => b - a)).toEqual(psi)
  })

  it('does not change the list it is given', () => {
    const before = products.map((p) => p.id)
    sortProducts(products, 'pressure')
    expect(products.map((p) => p.id)).toEqual(before)
  })
})

describe('searchProducts', () => {
  it('finds a part number typed without spaces, in lower case', () => {
    expect(searchProducts(products, 'adpt9nf16hpm').map((p) => p.id)).toEqual(['adpt-9nf-16hpm'])
  })

  it('finds a part number with its quotes and dots removed', () => {
    expect(searchProducts(products, 'pnipp6mp').length).toBeGreaterThan(0)
    expect(searchProducts(products, 'nut-04-unf').map((p) => p.id)).toEqual(['nut-04-unf'])
  })

  it('searches family, size, thread and material too', () => {
    expect(searchProducts(products, 'adaptor').length).toBe(90)
    expect(searchProducts(products, 'brass').length).toBe(products.filter((p) => p.materials.includes('Brass')).length)
    expect(searchProducts(products, 'BSPP').every((p) => (p.threadOrType ?? '').includes('BSPP'))).toBe(true)
  })

  it('needs every word to match', () => {
    const out = searchProducts(products, 'adaptor 16HPM')
    expect(out.length).toBeGreaterThan(0)
    expect(out.every((p) => p.familySlug === 'adaptor' && p.endCodes.includes('HPM'))).toBe(true)
  })

  it('returns everything for an empty or blank query', () => {
    expect(searchProducts(products, '')).toBe(products)
    expect(searchProducts(products, '   ')).toBe(products)
  })

  it('returns nothing for gibberish', () => {
    expect(searchProducts(products, 'zzzz')).toEqual([])
  })
})
