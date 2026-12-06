import { expect, test, type Page } from '@playwright/test'
import config from '../site.config'

/**
 * What every page must hold to, on a phone, a tablet and a desktop: no error in the console, nothing
 * wider than the screen, a title and a description, and no image without a name.
 */

const BASE = config.basePath.replace(/\/$/, '')
const PRODUCT_PAGES = ['products/adpt-12mp-16mpm/', 'products/nut-04-unf/', 'products/p-nipp-6mp-l-up-to-20k/', 'products/mc-4mp-2nm/', 'products/bend-45-04/']

const pages: [string, string, string | RegExp][] = [
  ['home', '', 'Find the fitting'],
  ['catalogue', 'catalogue/', 'Catalogue'],
  ['catalogue, filtered by link', 'catalogue/?f=adaptor,p=20000', 'Catalogue'],
  ['catalogue, search by link', 'catalogue/?q=adpt9nf16hpm', 'Catalogue'],
  ['family', 'families/adaptor/', 'Adaptor'],
  ['family without models', 'families/jic-nut/', 'JIC Nut'],
  ['decoder', 'decoder/', 'Decode a part number'],
  ['decoder with a number in the link', 'decoder/?q=ADPT%209NF-16HPM', 'Decode a part number'],
  ['configurator', 'configure/', 'Configurator'],
  ['configurator with choices in the link', 'configure/?f=adaptor&a=4MP&b=6MPM', 'Configurator'],
  ['request list', 'request/', 'Request list'],
  ['reference', 'reference/', 'Threads, sizes and codes'],
  ['find by dimension', 'find/', 'Find by dimension'],
  ['review mode', 'review/?review=1', 'Where every value comes from'],
  ['page that does not exist', 'this-page-does-not-exist/', /could not find|not found/i],
  ...PRODUCT_PAGES.map((p): [string, string, string | RegExp] => [`product ${p}`, p, /^NRB|ADPT|NUT|P\.NIPP|MC|BEND/]),
]

async function problems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = []
    const width = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth - width > 1) out.push(`page is ${document.documentElement.scrollWidth - width}px wider than the screen`)
    // names of what sticks out, to make a real overflow easy to find
    const wide = [...document.querySelectorAll('body *')]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        // something inside its own scrollable or clipped box (a table, the nav strip) does not widen the page
        return r.width > 0 && r.right > width + 1 && !el.closest('[style*="overflow"], .tbl-wrap, .drawing-life, .site-nav, .chip-row')
      })
      .slice(0, 3)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)}`)
    if (wide.length && out.some((line) => line.startsWith('page is'))) out.push(`elements past the right edge: ${wide.join(', ')}`)
    for (const img of document.querySelectorAll('img')) if (!img.alt && !img.closest('[aria-hidden="true"]')) out.push('image without alternative text')
    return out
  })
}

for (const [name, url, heading] of pages) {
  test(`${name}: loads cleanly`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`))

    const response = await page.goto(`${BASE}/${url}`, { waitUntil: 'networkidle' })
    expect(response?.status(), 'status').toBeLessThan(400)

    await expect(page.locator('h1').first(), 'heading').toContainText(heading)
    await expect(page).toHaveTitle(/NRB HYDRAULICS/)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{20,}/)
    expect(errors, 'console and network').toEqual([])
    expect(await problems(page), 'layout').toEqual([])

    // the page has hydrated: React is attached and the header's controls answer
    await expect(page.locator('html'), 'theme is set').toHaveAttribute('data-theme', 'dark')
    const unit = page.locator('.unit-toggle button', { hasText: /^mm$/ })
    await unit.click()
    await expect(unit, 'unit switch answers after hydration').toHaveAttribute('aria-pressed', 'true')
  })
}

test('staging build: every page carries the draft notice and is kept out of search engines', async ({ page }) => {
  const response = await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  const html = (await response?.text()) ?? ''
  expect(html).toContain('name="robots" content="noindex, nofollow"')
  await expect(page.getByRole('note')).toContainText('Draft for NRB review')
  const robots = await page.request.get(`${BASE}/robots.txt`)
  expect(await robots.text()).toBe('User-agent: *\nDisallow: /\n')
})

test('fonts are served from this site, not from a third party', async ({ page }) => {
  const hosts = new Set<string>()
  page.on('request', (r) => hosts.add(new URL(r.url()).host))
  await page.goto(`${BASE}/products/adpt-12mp-16mpm/`, { waitUntil: 'networkidle' })
  expect([...hosts].map((h) => h.split(':')[0])).toEqual(['localhost'])
})

test('the data index is published for the offline copy and the review tools', async ({ page }) => {
  const response = await page.request.get(`${BASE}/data/index.json`)
  expect(response.status()).toBe(200)
  const data = (await response.json()) as { products: unknown[][] }
  expect(data.products.length).toBe(280)
  expect(data.families.length).toBe(11)
})

test('a link with JavaScript switched off still shows the whole page', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: 'http://localhost:4173' })
  const page = await context.newPage()
  await page.goto(`${BASE}/products/adpt-12mp-16mpm/`, { waitUntil: 'load' })
  await expect(page.locator('h1')).toContainText('ADPT 12MP-16MPM')
  await expect(page.getByRole('heading', { name: 'Specification' })).toBeVisible()
  await expect(page.getByText('20,000 psi').first()).toBeVisible()
  await context.close()
})
