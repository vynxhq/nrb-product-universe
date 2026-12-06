import type { Unit } from './types'
import { MM_PER_INCH, parseInch } from './base'

const int = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** Nearest 1/64 of an inch, written the way NRB writes: 1 3/4", 7/64", 2". */
export function inchFraction(inches: number): string {
  const sixtyFourths = Math.round(inches * 64)
  const whole = Math.floor(sixtyFourths / 64)
  let num = sixtyFourths % 64
  let den = 64
  // reduce the fraction: 48/64 is 3/4, 34/64 is 17/32
  while (num > 0 && num % 2 === 0) {
    num /= 2
    den /= 2
  }
  if (num === 0) return `${whole}"`
  return `${whole ? `${whole} ` : ''}${num}/${den}"`
}
export function mmText(inches: number): string {
  return `${(inches * MM_PER_INCH).toFixed(2)} mm`
}

/** A decimal length in the chosen unit. */
export function formatLength(inches: number, unit: Unit): string {
  return unit === 'in' ? inchFraction(inches) : mmText(inches)
}

/** A dimension as NRB wrote it in the catalogue: unchanged in inches, converted to two decimals in millimetres. */
export function formatCatalogueLength(text: string | null | undefined, unit: Unit): string | null {
  if (!text) return null
  if (unit === 'in') return text
  const inches = parseInch(text)
  return inches === null ? text : mmText(inches)
}

/** The same dimension in the other unit, for the secondary line. */
export function otherUnitLength(text: string | null | undefined, unit: Unit): string | null {
  return unit === 'in' ? formatCatalogueLength(text, 'mm') : (() => {
    if (!text) return null
    const inches = parseInch(text)
    return inches === null ? text : inchFraction(inches)
  })()
}

export function formatPsi(psi: number): string {
  return `${int.format(psi)} psi`
}

export function formatBar(bar: number): string {
  return `${int.format(bar)} bar`
}

/** Pressure in the unit the visitor chose, with the other unit alongside. Inches go with psi, millimetres with bar. */
export function formatPressure(p: { psi: number; bar: number }, unit: Unit): { primary: string; secondary: string } {
  return unit === 'in'
    ? { primary: formatPsi(p.psi), secondary: formatBar(p.bar) }
    : { primary: formatBar(p.bar), secondary: formatPsi(p.psi) }
}

export function otherUnit(unit: Unit): Unit {
  return unit === 'in' ? 'mm' : 'in'
}
