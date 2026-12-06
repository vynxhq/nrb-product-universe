import { describe, expect, it } from 'vitest'
import { dashOf, inchTextOfDash, MM_PER_INCH, parseInch, withBase } from '../src/lib/base'
import { formatBar, formatCatalogueLength, formatLength, formatPressure, formatPsi, inchFraction, mmText, otherUnit, otherUnitLength } from '../src/lib/units'

describe('parseInch', () => {
  it('reads every way NRB writes a size', () => {
    expect(parseInch('1 3/4"')).toBe(1.75)
    expect(parseInch('7/64"')).toBeCloseTo(0.109375)
    expect(parseInch('2"')).toBe(2)
    expect(parseInch('0.083"')).toBeCloseTo(0.083)
    expect(parseInch(' 1 1/4" ')).toBe(1.25)
  })

  it('returns null for text that is not a size', () => {
    for (const text of ['', 'abc', '1/4', '3/4 x 1"', '1..5"', null, undefined]) expect(parseInch(text as string)).toBeNull()
  })
})

describe('dash sizes', () => {
  it('is the size in sixteenths of an inch', () => {
    expect(dashOf(0.25)).toBe(4)
    expect(dashOf(0.5625)).toBe(9)
    expect(dashOf(1)).toBe(16)
    expect(dashOf(2)).toBe(32)
  })

  it('is written back the way NRB writes it', () => {
    expect(inchTextOfDash(4)).toBe('1/4"')
    expect(inchTextOfDash(8)).toBe('1/2"')
    expect(inchTextOfDash(16)).toBe('1"')
    expect(inchTextOfDash(20)).toBe('1 1/4"')
    expect(inchTextOfDash(5)).toBe('5/16"')
  })

  it('round-trips with parseInch for every size code', () => {
    for (const dash of [2, 4, 5, 6, 8, 9, 10, 12, 16, 20, 24, 32]) expect(dashOf(parseInch(inchTextOfDash(dash))!)).toBe(dash)
  })
})

describe('inchFraction', () => {
  it('writes fractions with a space between the whole number and the fraction', () => {
    expect(inchFraction(1.75)).toBe('1 3/4"')
    expect(inchFraction(0.75)).toBe('3/4"')
    expect(inchFraction(0.5)).toBe('1/2"')
    expect(inchFraction(0.140625)).toBe('9/64"')
    expect(inchFraction(0)).toBe('0"')
    expect(inchFraction(2)).toBe('2"')
    expect(inchFraction(3.375)).toBe('3 3/8"')
    expect(inchFraction(1.375)).toBe('1 3/8"')
  })

  it('rounds to the nearest 1/64 and reduces the fraction', () => {
    expect(inchFraction(0.109375)).toBe('7/64"')
    expect(inchFraction(0.109)).toBe('7/64"')
    expect(inchFraction(0.140625)).toBe('9/64"')
    expect(inchFraction(0.53125)).toBe('17/32"')
  })
})

describe('formatLength and formatCatalogueLength', () => {
  it('gives inches in fractions and millimetres to two decimals', () => {
    expect(formatLength(1.75, 'in')).toBe('1 3/4"')
    expect(formatLength(1.75, 'mm')).toBe('44.45 mm')
    expect(mmText(1)).toBe('25.40 mm')
    expect(MM_PER_INCH).toBe(25.4)
  })

  it('prints a catalogue value unchanged in inches and converts it to millimetres', () => {
    expect(formatCatalogueLength('1 3/4"', 'in')).toBe('1 3/4"')
    expect(formatCatalogueLength('1 3/4"', 'mm')).toBe('44.45 mm')
    expect(formatCatalogueLength('7/64"', 'mm')).toBe('2.78 mm')
  })

  it('returns null when there is no value', () => {
    expect(formatCatalogueLength(null, 'in')).toBeNull()
    expect(formatCatalogueLength(undefined, 'mm')).toBeNull()
    expect(formatCatalogueLength('', 'mm')).toBeNull()
  })

  it('gives the other unit for the secondary line', () => {
    expect(otherUnitLength('1 3/4"', 'in')).toBe('44.45 mm')
    expect(otherUnitLength('1 3/4"', 'mm')).toBe('1 3/4"')
    expect(otherUnitLength(null, 'mm')).toBeNull()
    expect(otherUnit('in')).toBe('mm')
    expect(otherUnit('mm')).toBe('in')
  })
})

describe('pressure', () => {
  it('is written with a thousands separator', () => {
    expect(formatPsi(20000)).toBe('20,000 psi')
    expect(formatBar(1379)).toBe('1,379 bar')
  })

  it('follows the unit the visitor chose, with the other unit alongside', () => {
    expect(formatPressure({ psi: 20000, bar: 1379 }, 'in')).toEqual({ primary: '20,000 psi', secondary: '1,379 bar' })
    expect(formatPressure({ psi: 20000, bar: 1379 }, 'mm')).toEqual({ primary: '1,379 bar', secondary: '20,000 psi' })
  })
})

describe('withBase', () => {
  it('puts the base path in front of every asset', () => {
    const base = import.meta.env.BASE_URL
    expect(withBase('models/adaptor/a.glb')).toBe(`${base}models/adaptor/a.glb`)
    expect(withBase('/data/index.json')).toBe(`${base}data/index.json`)
  })
})
