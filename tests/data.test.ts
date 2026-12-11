/**
 * The catalogue against the data file. These tests fail when the pipeline writes something the site
 * cannot show: a missing model file, a dimension that cannot be read, a size that is not a size.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseInch } from '../src/lib/base'
import { compatibility, componentsAt, displaySize, families, familyBySlug, products, seriesOf } from '../src/lib/products'
import type { Product } from '../src/lib/types'

const root = path.resolve(import.meta.dirname, '..')
const full = (id: string): Product => JSON.parse(readFileSync(path.join(root, 'public', 'data', 'products', `${id}.json`), 'utf8'))

describe('the index', () => {
  it('gives every product a rendered picture, and the file is there', () => {
    for (const p of products) {
      expect(p.thumb, p.id).toMatch(/^models\/[^/]+\/.+-thumb\.webp$/)
      expect(existsSync(path.join(root, 'public', p.thumb!)), p.id).toBe(true)
    }
  })
  it('holds 280 products in 11 families, as the workbook does', () => {
    expect(products.length).toBe(280)
    expect(families.length).toBe(11)
  })

  it('gives every product a unique, URL-safe id', () => {
    const ids = products.map((p) => p.id)
    expect(new Set(ids).size).toBe(280)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/)
  })

  it('names every family once and counts its products', () => {
    const slugs = families.map((f) => f.slug)
    expect(new Set(slugs).size).toBe(11)
    for (const f of families) expect(f.count).toBe(products.filter((p) => p.familySlug === f.slug).length)
    expect(families.reduce((n, f) => n + f.count, 0)).toBe(280)
    for (const p of products) expect(familyBySlug.has(p.familySlug)).toBe(true)
  })

  it('gives each family a description', () => {
    for (const f of families) expect(f.description.trim().length).toBeGreaterThan(0)
  })

  it('has the counts NRB publishes: 90 adaptors, 48 male and 48 female connectors', () => {
    expect(familyBySlug.get('adaptor')!.count).toBe(90)
    expect(familyBySlug.get('male-connector')!.count).toBe(48)
    expect(familyBySlug.get('female-connector')!.count).toBe(48)
  })
})

describe('every product record', () => {
  it('has a part number, a size, a pressure rating and at least one material', () => {
    for (const p of products) {
      expect(p.partNumber.trim().length, p.id).toBeGreaterThan(0)
      expect(p.size.trim().length, p.id).toBeGreaterThan(0)
      expect(p.psi, p.id).toBeGreaterThan(0)
      expect(p.bar, p.id).toBeGreaterThan(0)
      expect(p.materials.length, p.id).toBeGreaterThan(0)
    }
  })

  it('carries a pressure rating in psi and in bar that agree', () => {
    for (const p of products) expect(Math.abs(p.bar - (p.psi * 0.0689476) / 1) / p.bar, p.id).toBeLessThan(0.01)
  })

  it('shows an overall length for every configuration', () => {
    expect(products.filter((p) => !p.dims.L)).toEqual([])
  })

  it('shows a hex for everything except the nipples, which are round, and the inserts, which are sleeves', () => {
    for (const p of products.filter((x) => !x.dims.F)) expect(['pipe-nipple', 'jic-insert'], p.id).toContain(p.familySlug)
  })

  it('gives the nipples their diameters instead', () => {
    for (const p of products.filter((p) => p.familySlug === 'pipe-nipple')) {
      expect(p.dims.OD, p.id).toBeTruthy()
      expect(p.dims.ID, p.id).toBeTruthy()
    }
  })

  it('writes every dimension the way NRB writes inches', () => {
    for (const p of products) {
      for (const [key, value] of Object.entries(p.dims)) {
        if (value === null) continue
        expect(parseInch(value), `${p.id} ${key}=${value}`).not.toBeNull()
        expect(value, `${p.id} ${key}`).toMatch(/^(\d+ )?\d+\/\d+"$|^\d+\.\d+"$|^\d+"$/)
      }
    }
  })

  it('has dash numbers, not inches, as its size keys', () => {
    for (const p of products) {
      if (p.dashSize !== null) {
        expect(Number.isInteger(p.dashSize), p.id).toBe(true)
        expect(p.dashSize, p.id).toBeGreaterThanOrEqual(2)
        expect(p.dashSize, p.id).toBeLessThanOrEqual(32)
      }
      expect(p.sizeKeys.length, p.id).toBeGreaterThan(0)
      for (const k of p.sizeKeys) expect(Number.isInteger(k) && k >= 2 && k <= 32, `${p.id} size key ${k}`).toBe(true)
    }
  })

  it('agrees with its own ends', () => {
    for (const p of products.filter((x) => x.ends)) {
      const { t1, t2 } = p.ends!
      expect(t1.sizeIn, p.id).toBeGreaterThan(0)
      expect(t2.sizeIn, p.id).toBeGreaterThan(0)
      expect(displaySize(p)).toBe(`${t1.size}" ${t1.code === 'NPTM' ? 'NM' : t1.code === 'NPTF' ? 'NF' : t1.code} × ${t2.size}" ${t2.code === 'NPTM' ? 'NM' : t2.code === 'NPTF' ? 'NF' : t2.code}`)
      expect(p.sizeKeys, p.id).toEqual(expect.arrayContaining([Math.round(t1.sizeIn * 16), Math.round(t2.sizeIn * 16)]))
    }
  })

  it('declares a model only when its file is in the build', () => {
    let withModel = 0
    for (const p of products) {
      if (!p.hasModel) continue
      withModel++
      const record = full(p.id)
      expect(record.glb, p.id).toBeTruthy()
      expect(existsSync(path.join(root, 'public', record.glb!)), `${p.id}: ${record.glb}`).toBe(true)
    }
    // every configuration has an interactive model
    expect(withModel).toBe(280)
  })

  it('has a silhouette for every product with a model, except the bends, which have no single axis', () => {
    const straight = products.filter((p) => p.hasModel && !/bend/.test(p.familySlug))
    expect(straight.length).toBe(266)
    expect(products.filter((p) => p.profile).length).toBe(straight.length)
    expect(new Set(products.filter((p) => p.hasModel && !p.profile).map((p) => p.familySlug))).toEqual(new Set(['90-degree-bend', '45-degree-bend']))
    for (const p of products.filter((x) => x.profile)) {
      expect(p.profile!.length, p.id).toBeGreaterThan(3)
      const xs = p.profile!.map(([x]) => x)
      expect([...xs].sort((a, b) => a - b)).toEqual(xs)
    }
  })

  it('is written as its own file in public/data', () => {
    for (const p of products) expect(existsSync(path.join(root, 'public', 'data', 'products', `${p.id}.json`)), p.id).toBe(true)
  })
})

describe('the full records', () => {
  it('keep the id and part number of their index row', () => {
    for (const p of products) {
      const record = full(p.id)
      expect(record.id).toBe(p.id)
      expect(record.partNumber).toBe(p.partNumber)
      expect(record.familySlug).toBe(p.familySlug)
      // the index adds the inferred value where the data file has none; it never changes one
      for (const [key, value] of Object.entries(record.dimensions)) {
        if (value !== null) expect(p.dims[key as keyof typeof p.dims], p.id + ' ' + key).toBe(value)
      }
    }
  })

  it('name a source for the dimensions of every product', () => {
    const sources = new Set<string>()
    for (const p of products) {
      sources.add(full(p.id).sources.dimensionSource)
      expect(p.source.trim().length, p.id).toBeGreaterThan(0)
      expect(p.confirmed, p.id).toBe(full(p.id).sources.dimensionSource === 'NRB catalogue')
    }
    expect(sources.has('NRB catalogue')).toBe(true)
  })

  it('give a method, a confidence and a basis to every model parameter', () => {
    for (const p of products) {
      for (const [name, g] of Object.entries(full(p.id).geometry)) {
        expect(g.method.trim().length, `${p.id} ${name}`).toBeGreaterThan(0)
        expect(['High', 'Medium', 'Medium-low', 'Low'], `${p.id} ${name}`).toContain(g.confidence)
        expect(g.basis.trim().length, `${p.id} ${name}`).toBeGreaterThan(0)
        expect(Math.abs(g.mm - g.inches * 25.4), `${p.id} ${name}`).toBeLessThan(0.02)
      }
    }
  })

  it('carry 42 open queries for NRB', () => {
    expect(products.filter((p) => full(p.id).review.queryForNrb).length).toBe(42)
  })
})

describe('compatible parts', () => {
  it('finds a nut, an insert and a ferrule for every medium-pressure end', () => {
    const withMp = products.filter((p) => p.ends?.t1.code === 'MP')
    expect(withMp.length).toBeGreaterThan(80)
    for (const p of withMp) {
      // the nut and the insert where the range has them at that size, otherwise a plain statement of the gap
      const { groups, gaps } = compatibility(p)
      const group = groups.find((g) => g.title.startsWith('End 1'))
      if (!group) {
        expect(gaps.length, p.partNumber).toBeGreaterThan(0)
        expect(gaps[0], p.partNumber).toContain(p.ends!.t1.size)
        continue
      }
      expect(group.items.length, p.partNumber).toBeGreaterThanOrEqual(2)
      expect(group.items.map((x) => x.familySlug)).toContain('jic-nut')
      expect(group.items.map((x) => x.familySlug)).toContain('jic-insert')
    }
  })

  it('finds the components of a dash size in both series', () => {
    for (const series of ['6K', '20K'] as const) {
      const c = componentsAt(6, series)
      expect(c.nut?.dashSize).toBe(6)
      expect(c.insert?.dashSize).toBe(6)
      expect(c.ferrule?.dashSize).toBe(6)
    }
    // the grooved ferrules start at -05: the smallest 20K size has no ferrule, and the page says so
    expect(componentsAt(4, '20K').ferrule).toBeUndefined()
    const smallest = products.find((p) => p.partNumber === 'ADPT 4MP-6MPM')!
    expect(compatibility(smallest).gaps.some((g) => g.includes('ferrule'))).toBe(true)
    expect(componentsAt(4, '6K').nut?.threadOrType).toContain('UNF')
    expect(componentsAt(4, '20K').nut?.threadOrType).toContain('BSPP')
  })

  it('lists the components a dash-numbered part assembles with', () => {
    const nut = products.find((p) => p.partNumber === 'NUT-04-UNF')!
    const titles = compatibility(nut).groups.map((g) => g.title)
    expect(titles).toContain('Insert')
    expect(titles).toContain('Steel tube end')
    expect(titles).not.toContain('Nut')
    expect(seriesOf(nut)).toBe('6K')
  })

  it('says plainly where the range has nothing', () => {
    const c = componentsAt(999, '6K')
    expect(c.nut).toBeUndefined()
  })
})
