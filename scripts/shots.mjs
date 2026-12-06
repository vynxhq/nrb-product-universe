/**
 * Looks at the built site the way a visitor does: opens pages at phone and desktop widths, saves screenshots
 * to reports/shots, and fails on any console error or horizontal overflow.
 * Usage: node scripts/shots.mjs   (the preview server must be running: npm run preview)
 */
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const base = process.env.NRB_BASE ?? 'http://localhost:4173/nrb-product-universe/'
const out = path.resolve('reports/shots')
mkdirSync(out, { recursive: true })

const pages = [
  ['home', ''],
  ['catalogue', 'catalogue/'],
  ['family-adaptor', 'families/adaptor/'],
  ['family-nut', 'families/jic-nut/'],
  ['product-model', 'products/adpt-4mp-6mpm/'],
  ['product-schematic', 'products/nut-04-unf/'],
  ['product-nipple', 'products/p-nipp-6mp-l-up-to-20k/'],
  ['product-3d', 'products/adpt-12mp-16mpm/'],
  ['decoder', 'decoder/?q=ADPT%209NF-16HPM'],
  ['configure', 'configure/?f=adaptor&a=4MP&b=6MPM'],
  ['request', 'request/'],
  ['reference', 'reference/'],
  ['find', 'find/'],
  ['review', 'review/'],
  ['not-found', 'nothing-here/'],
]

const widths = [360, 1440]
const browser = await chromium.launch()
let problems = 0
for (const width of widths) {
  const context = await browser.newContext({ viewport: { width, height: width === 360 ? 740 : 900 }, deviceScaleFactor: 1 })
  for (const [name, url] of pages) {
    const page = await context.newPage()
    const errors = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(base + url, { waitUntil: 'networkidle' })
    if (name === 'product-3d') {
      await page.mouse.move(width / 2, 300)
      await page.waitForTimeout(2500)
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    const wide = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && !el.closest('.tbl-wrap, .drawing-life')).slice(0, 4).map((el) => `${el.tagName}.${String(el.className).slice(0, 40)}`))
    await page.screenshot({ path: path.join(out, `${name}-${width}.png`), fullPage: name !== 'catalogue' && name !== 'reference' })
    const status = errors.length || overflow > 1 ? 'PROBLEM' : 'ok'
    if (status === 'PROBLEM') problems++
    console.log(`${status.padEnd(7)} ${String(width).padEnd(5)} ${name.padEnd(20)} overflow=${overflow} ${errors.map((e) => `ERR: ${e.slice(0, 160)}`).join(' | ')} ${wide.join(' ')}`)
    await page.close()
  }
  await context.close()
}
await browser.close()
process.exitCode = problems ? 1 : 0
