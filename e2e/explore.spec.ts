import { expect, test, type Page } from '@playwright/test'
import config from '../site.config'

/** Explore: finding a product, reading it, and sharing the view. */

const BASE = config.basePath
const go = (path: string) => `${BASE}${path}`

/** The published index, as a browser receives it. Row: [id, part number, family slug, ...] */
async function catalogue(request: import('@playwright/test').APIRequestContext): Promise<{ products: [string, string, string][] }> {
  const response = await request.get(go('data/index.json'))
  expect(response.status()).toBe(200)
  return (await response.json()) as { products: [string, string, string][] }
}

/** Product links on a list page. The cards are in the page at every width; the table repeats them from tablet width up. */
const productLinks = (page: Page) => page.locator('a.pcard[href*="/products/"]')

test('home names all 11 families and every one is one click away', async ({ page }) => {
  await page.goto(go(''), { waitUntil: 'networkidle' })
  const links = page.locator('a[href*="/families/"]')
  expect(await links.count()).toBeGreaterThanOrEqual(11)
  await expect(page.getByRole('heading', { name: /Start from what the part does/ })).toBeVisible()
})

test('all 280 products are reachable in three clicks: home, family, product', async ({ page, request }) => {
  test.slow()
  await page.goto(go(''), { waitUntil: 'networkidle' })
  const { products } = await catalogue(request)
  const families = await page.locator('.tile[href*="/families/"]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')!))
  expect(families.length).toBe(11)

  const expected = new Map<string, string[]>()
  for (const [id, , slug] of products) expected.set(slug, [...(expected.get(slug) ?? []), id])

  const reached = new Set<string>()
  for (const family of families) {
    await page.goto(new URL(family, page.url()).href, { waitUntil: 'networkidle' })
    const ids = await productLinks(page).evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')!.match(/\/products\/([^/]+)/)![1]!))
    const slug = family.match(/\/families\/([^/]+)/)![1]!
    expect(new Set(ids).size, `${slug} lists each of its products`).toBe(expected.get(slug)!.length)
    for (const id of ids) reached.add(id)
  }
  expect(reached.size).toBe(280)
})

test('every product page opens from a direct link', async ({ page, request }) => {
  const { products } = await catalogue(request)
  test.slow()
  const ids = products.map(([id]) => id)
  const missing: string[] = []
  for (const id of ids) {
    const response = await request.get(go(`products/${id}/`))
    if (response.status() !== 200 || !(await response.text()).includes('id="root"')) missing.push(id)
  }
  expect(missing).toEqual([])
  // and one of them is a real page with its own title
  await page.goto(go(`products/${ids[137]}/`), { waitUntil: 'networkidle' })
  await expect(page).toHaveTitle(/NRB HYDRAULICS/)
})

test('catalogue: a filter link reproduces the view, with the right count', async ({ page }, testInfo) => {
  await page.goto(go('catalogue/?f=adaptor'), { waitUntil: 'networkidle' })
  await expect(page.locator('.result-line')).toContainText('Showing 90 of 280')
  expect(await productLinks(page).count()).toBe(90)
  // on a phone the filters sit behind a button; from tablet width the panel is always in view
  if (testInfo.project.name === 'mobile') await expect(page.getByRole('button', { name: /Filters/ }).first()).toBeVisible()
})

test('catalogue: filters combine and count what each choice would give', async ({ page }) => {
  await page.goto(go('catalogue/?f=adaptor'), { waitUntil: 'networkidle' })
  await expect(page.locator('.result-line')).toContainText('Showing 90 of 280')
  // add a pressure filter through the address bar and read the result.
  // The pre-rendered page holds the unfiltered catalogue and the filters apply once it has hydrated, so
  // wait for the filtered count instead of reading whatever is on screen at the first moment.
  await page.goto(go('catalogue/?f=adaptor&p=10000'), { waitUntil: 'networkidle' })
  const shownNow = async () => Number((await page.locator('.result-line').innerText()).match(/Showing (\d+)/)![1])
  await expect.poll(shownNow, { timeout: 15_000 }).toBeLessThan(90)
  const shown = await shownNow()
  expect(shown).toBeGreaterThan(0)
  expect(shown).toBeLessThan(90)
  expect(await productLinks(page).count()).toBe(shown)
  expect(page.url()).toContain('p=10000')
})

test('catalogue: filters that cancel out give a no-results state with a way out', async ({ page }) => {
  await page.goto(go('catalogue/?f=jic-nut&t=NPT'), { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: 'No configuration matches' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Send as custom request' })).toBeVisible()
  await page.getByRole('button', { name: /Clear all filters/ }).first().click()
  await expect(page.locator('.result-line')).toContainText('Showing 280 of 280')
})

test('catalogue: the size filter finds a dash-numbered family', async ({ page }) => {
  // size -04 nuts come in two thread series
  await page.goto(go('catalogue/?f=jic-nut&s=4'), { waitUntil: 'networkidle' })
  await expect(page.locator('.result-line')).toContainText('Showing 2 of 280')
  await expect(productLinks(page).filter({ hasText: 'NUT-04-UNF' })).toHaveAttribute('href', /nut-04-unf/)
  await expect(productLinks(page).filter({ hasText: 'NUT-04-BSPP' })).toHaveAttribute('href', /nut-04-bspp/)
})

test('catalogue: search forgives case, spaces and dashes', async ({ page }) => {
  await page.goto(go('catalogue/?q=adpt9nf16hpm'), { waitUntil: 'networkidle' })
  await expect(page.locator('.result-line')).toContainText('Showing 1 of 280')
  await expect(productLinks(page).first()).toHaveAttribute('href', /adpt-9nf-16hpm/)
  // the same from the box on the page
  await page.goto(go('catalogue/'), { waitUntil: 'networkidle' })
  const box = page.getByRole('searchbox', { name: 'Search the catalogue' })
  await box.fill('  NUT 04 UNF ')
  await box.press('Enter')
  await expect(productLinks(page).filter({ hasText: 'NUT-04-UNF' })).toHaveAttribute('href', /nut-04-unf/)
  expect(page.url()).toContain('q=NUT+04+UNF')
})

test('catalogue: typing then clearing the box restores the whole list', async ({ page }) => {
  await page.goto(go('catalogue/'), { waitUntil: 'networkidle' })
  const box = page.getByRole('searchbox', { name: 'Search the catalogue' })
  await box.fill('zzzz')
  await box.press('Enter')
  await expect(page.getByRole('heading', { name: 'No configuration matches' })).toBeVisible()
  await box.fill('')
  await expect(page.locator('.result-line')).toContainText('Showing 280 of 280')
})

test('catalogue: sort order is kept in the link', async ({ page }) => {
  await page.goto(go('catalogue/?sort=pressure'), { waitUntil: 'networkidle' })
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue('pressure')
})

test('decoder: reads a number typed however it comes', async ({ page }) => {
  await page.goto(go('decoder/'), { waitUntil: 'networkidle' })
  const box = page.locator('#decoder-input')
  // without spaces or dashes, in lower case
  await box.fill('adpt9nf16hpm')
  await expect(box).toHaveValue('adpt9nf16hpm')
  await expect(page.locator('.callout-ok')).toContainText('Reads as: Adaptor, 9/16" NPT female end to 1" high-pressure male end')
  await expect(page.locator('.d-seg')).toHaveText(['ADPT', '9', 'NF', '16', 'HPM'])
  expect(page.url()).toContain('q=adpt9nf16hpm')
  // and as the catalogue writes it
  await box.fill('P.NIPP-6MP-L"')
  await expect(page.locator('.callout-ok')).toContainText('Pipe nipple, 3/8" medium-pressure female thread, length as specified')
  await expect(page.getByRole('heading', { name: 'In the range' })).toBeVisible()
  expect(page.url()).toContain('q=P.NIPP-6MP-L')
  // a link carries the number
  await page.goto(go('decoder/?q=NUT-04-UNF'), { waitUntil: 'networkidle' })
  await expect(box).toHaveValue('NUT-04-UNF')
  await expect(page.locator('a.pcard').first()).toHaveAttribute('href', /nut-04-unf/)
})

test('decoder: a number NRB does not make becomes a custom request', async ({ page }) => {
  await page.goto(go('decoder/?q=ADPT%202MP-4MPM'), { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: 'Not a standard combination' })).toBeVisible()
  await page.getByRole('link', { name: 'Ask NRB for this as a custom request' }).click()
  await expect(page).toHaveURL(/configure\/\?custom=1&pn=ADPT(%20|\+)2MP-4MPM/)
  await expect(page.getByRole('heading', { name: 'Tell NRB what you need' })).toBeVisible()
  await expect(page.getByText('Part number you entered: ADPT 2MP-4MPM')).toBeVisible()
})

test('decoder: a number from another maker is said so, plainly', async ({ page }) => {
  await page.goto(go('decoder/?q=XYZ-99'), { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: "This is not written in NRB's coding system" })).toBeVisible()
})

test('product page: drawing, specification, compatible parts and enquiry buttons', async ({ page }) => {
  await page.goto(go('products/adpt-12mp-16mpm/'), { waitUntil: 'networkidle' })
  await expect(page.locator('h1')).toContainText('ADPT 12MP-16MPM')
  await expect(page.getByRole('heading', { name: 'Specification' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Dimensioned drawing' })).toBeVisible()
  await expect(page.getByText('End 1, 3/4" MP: assembles with')).toBeVisible()
  await expect(page.getByRole('link', { name: /NUT-12-BSPP/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /INSERT-12-BSPP/ })).toBeVisible()
  await expect(page.locator('.facts').getByText('20,000 psi')).toBeVisible()

  const mail = page.getByRole('link', { name: 'Email' }).first()
  await expect(mail).toHaveAttribute('href', /^mailto:zehra@nrbhydro\.com\?subject=/)
  expect(decodeURIComponent((await mail.getAttribute('href'))!)).toContain('ADPT 12MP-16MPM')
  const whatsapp = page.getByRole('link', { name: 'WhatsApp' }).first()
  await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/919320430030\?text=/)
})

test('product page: a bend, which has no side view to dimension, still has a complete page', async ({ page }) => {
  await page.goto(go('products/bend-90-04/'), { waitUntil: 'networkidle' })
  await expect(page.locator('h1')).toContainText('BEND-90-04')
  await expect(page.locator('.stage-tag').getByText('Schematic, not to scale')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Schematic drawing of a 90 degree bend, not to scale' }).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Specification' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Email' }).first()).toHaveAttribute('href', /BEND-90-04/)
})

test('product page: dimensions and life size switch on and off', async ({ page }) => {
  await page.goto(go('products/adpt-12mp-16mpm/'), { waitUntil: 'networkidle' })
  const toggle = page.getByRole('button', { name: 'Dimensions on' })
  await toggle.click()
  await expect(page.getByRole('button', { name: 'Dimensions off' })).toHaveAttribute('aria-pressed', 'false')
  const drawing = page.locator('section[aria-labelledby="drawing-h"]')
  await drawing.getByRole('button', { name: 'Life size' }).click()
  await expect(drawing.locator('.drawing-life svg')).toHaveCount(1)
})

test('product page: the compatible parts can be added from the list', async ({ page }) => {
  await page.goto(go('products/adpt-12mp-16mpm/'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Add NUT-12-BSPP to the request list' }).click()
  await expect(page.getByRole('link', { name: /Request list, 1 lines?/ })).toBeVisible()
})

test('find by dimension: a hex size finds the candidates', async ({ page }) => {
  await page.goto(go('find/'), { waitUntil: 'networkidle' })
  await page.getByRole('combobox', { name: 'Value' }).selectOption({ index: 1 })
  await expect(page.locator('.result-line')).toContainText(/of 280 configurations with hex across flats/)
  expect(await productLinks(page).count()).toBeGreaterThan(0)
})

test('reference: every tool is on the page and links into the catalogue', async ({ page }) => {
  await page.goto(go('reference/'), { waitUntil: 'networkidle' })
  for (const name of ['Thread chart', 'Dash sizes', 'Size codes and item codes', 'Glossary']) await expect(page.getByRole('heading', { name })).toBeVisible()
  await page.locator('#dash').getByRole('link').first().click()
  await expect(page).toHaveURL(/catalogue\/?\?s=\d+/)
})

test('review mode is an extra panel, opened from the footer and remembered for the visit', async ({ page }) => {
  await page.goto(go('products/adpt-16nf-6mpm/'), { waitUntil: 'networkidle' })
  await expect(page.locator('body')).not.toContainText('Review notes')
  await page.getByRole('button', { name: 'Review mode (NRB validation)' }).click()
  await expect(page.getByRole('heading', { name: 'Review notes' })).toBeVisible()
  await expect(page.locator('body')).toContainText('All ')
  // still on after moving to another page
  await page.getByRole('navigation', { name: 'Main' }).first().getByRole('link', { name: 'Catalogue' }).click()
  await expect(page.getByRole('link', { name: 'Review mode' })).toBeVisible()
  await expect(page.locator('.result-line')).toBeVisible()
  expect(await page.locator('th', { hasText: 'NRB confirmed' }).count()).toBeGreaterThan(0)
})
