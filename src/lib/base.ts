/** Absolute path helper: every asset, link and fetch goes through here so the site works under any base path. */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`
  return `${base}${path.replace(/^\//, '')}`
}

export function productPath(id: string): string {
  return `/products/${encodeURIComponent(id)}`
}

export function familyPath(slug: string): string {
  return `/families/${encodeURIComponent(slug)}`
}

/** Decimal inches from a size as NRB writes it ('1 1/4"', '7/64"', '0.083"'), or null when the text is not a size. */
export function parseInch(text: string): number | null {
  const m = /^\s*(?:(\d+)(?:\s+(\d+)\/(\d+))?|(\d+)\/(\d+)|(\d+\.\d+))\s*"\s*$/.exec(text)
  if (!m) return null
  if (m[1] !== undefined) return Number(m[1]) + (m[2] !== undefined ? Number(m[2]) / Number(m[3]) : 0)
  if (m[4] !== undefined) return Number(m[4]) / Number(m[5])
  return Number(m[6])
}

export const MM_PER_INCH = 25.4

/** Nominal size in sixteenths of an inch: 1/4" is -04, 9/16" is -09. */
export function dashOf(sizeIn: number): number {
  return Math.round(sizeIn * 16)
}

export function inchTextOfDash(dash: number): string {
  const whole = Math.floor(dash / 16)
  let rest = dash % 16
  let den = 16
  // 2/16 of an inch is written 1/8, as NRB writes it
  while (rest > 0 && rest % 2 === 0) {
    rest /= 2
    den /= 2
  }
  const frac = rest ? `${rest}/${den}` : ''
  if (whole === 0) return `${frac}"`
  return frac ? `${whole} ${frac}"` : `${whole}"`
}
