import { expect, test, type Page } from '@playwright/test'
import config from '../site.config'

/** The 3D page, and the 3D control on every list, which must always end on a live model. */

const BASE = config.basePath
const go = (path: string) => `${BASE}${path}`

/** A model is on the stage and drawn. */
const drawn = (page: Page) => expect(page.locator('.stage-canvas canvas[data-ready="true"]'), 'the model is drawn').toHaveCount(1, { timeout: 45_000 })

test('the 3D page opens with a ready model, and the part and family can be changed in place', async ({ page }) => {
  test.slow()
  await page.goto(go('3d/'), { waitUntil: 'networkidle' })
  await expect(page).toHaveTitle(/3D models/)
  await expect(page.getByRole('heading', { level: 1, name: '3D models' })).toBeVisible()
  await drawn(page)
  const shown = page.locator('.models-pn')
  await expect(shown).toHaveText('NUT-04-UNF')

  // another part of the family, from the picker
  const picker = page.getByRole('complementary', { name: 'Choose a model' })
  await expect(picker.getByRole('listitem')).toHaveCount(17)
  await picker.getByRole('button', { name: /NUT-05-UNF/ }).click()
  await expect(shown).toHaveText('NUT-05-UNF')
  await expect(page).toHaveURL(/p=nut-05-unf/)
  await drawn(page)

  // another family, from its chip
  await page.getByRole('button', { name: /^90 Degree Bend/ }).click()
  await expect(page.locator('.models-pn')).toHaveText(/BEND-/)
  await expect(page).toHaveURL(/f=90-degree-bend/)
  await expect(picker.getByRole('listitem')).toHaveCount(7)
  await drawn(page)

  // stepping through the range
  const before = await page.locator('.models-pn').innerText()
  await page.getByRole('button', { name: /^Next/ }).click()
  await expect(page.locator('.models-pn')).not.toHaveText(before)
  await drawn(page)
  await page.getByRole('button', { name: /^Previous/ }).click()
  await expect(page.locator('.models-pn')).toHaveText(before)
  await drawn(page)
})

test('a link to one model opens the 3D page on that model', async ({ page }) => {
  test.slow()
  await page.goto(go('3d/?p=bend-90-08'), { waitUntil: 'networkidle' })
  await expect(page.locator('.models-pn')).toHaveText('BEND-90-08')
  await expect(page.getByRole('complementary', { name: 'Choose a model' }).getByRole('heading')).toHaveText('90 Degree Bend')
  await drawn(page)
})

test('the 3D page adds a line to the request and leads to the product page', async ({ page }) => {
  test.slow()
  await page.goto(go('3d/?p=bend-90-08'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Add to request' }).click()
  await expect(page.getByRole('link', { name: /Request list, 1 line/ }).first()).toBeVisible()
  await page.getByRole('link', { name: 'Full details' }).click()
  await expect(page).toHaveURL(/products\/bend-90-08\//)
  await expect(page.locator('h1')).toContainText('BEND-90-08')
})

test('a 3D link opens a product page with its model already on', async ({ page }) => {
  test.slow()
  await page.goto(go('products/adpt-12mp-16mpm/?view=3d'), { waitUntil: 'networkidle' })
  await drawn(page)
  await expect(page.locator('.stage-tag')).toContainText('Interactive 3D')
  // the rest of the page is the ordinary product page
  await expect(page.getByRole('heading', { name: 'Specification' })).toBeVisible()
})

test('"3D models" is in the navigation of every kind of page', async ({ page }) => {
  for (const path of ['', 'catalogue/', 'families/adaptor/', 'products/adpt-12mp-16mpm/', 'decoder/', 'reference/']) {
    await page.goto(go(path), { waitUntil: 'networkidle' })
    const link = page.getByRole('navigation', { name: 'Main' }).first().getByRole('link', { name: '3D models' })
    await expect(link, path).toHaveAttribute('href', /\/3d\/$/)
    await expect(page.getByRole('contentinfo').getByRole('link', { name: '3D models' }), `${path} footer`).toHaveAttribute('href', /\/3d\/$/)
  }
})

test('the phone tab bar has a 3D tab beside the other four', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'the tab bar is the phone navigation')
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto(go(''), { waitUntil: 'networkidle' })
  const tabbar = page.getByRole('navigation', { name: 'Main' }).last()
  await expect(tabbar.getByRole('link')).toHaveCount(5)
  await expect(tabbar.getByRole('link', { name: '3D', exact: true })).toHaveAttribute('href', /\/3d\/$/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  await tabbar.getByRole('link', { name: '3D', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: '3D models' })).toBeVisible()
  await expect(tabbar.getByRole('link', { name: '3D', exact: true })).toHaveAttribute('aria-current', 'page')
})

test('home: a 3D showcase, a 3D count on every family tile, and a stat that leads to the models', async ({ page }) => {
  await page.goto(go(''), { waitUntil: 'networkidle' })
  const showcase = page.getByRole('region', { name: 'See every part in 3D' })
  await expect(showcase.getByRole('link', { name: 'Open in 3D' })).toHaveAttribute('href', /\/3d\/\?p=/)
  await expect(showcase.getByRole('link', { name: 'All 280 models' })).toHaveAttribute('href', /\/3d\/$/)
  const stat = page.getByRole('link', { name: /See the 280 configurations as 3D models/ })
  await expect(stat).toHaveAttribute('href', /\/3d\/$/)
  const tiles = page.locator('.tile .tile-3d')
  await expect(tiles).toHaveCount(11)
  await expect(tiles.first()).toContainText(/\d+ in 3D/)
  // each family says its own thing, once
  const described = page.locator('a.tile[href*="/families/"]')
  await expect(described).toHaveCount(11)
  for (const tile of await described.all()) await expect(tile.locator('p')).toHaveCount(1)
  expect(new Set(await described.locator('p').allInnerTexts()).size, 'eleven different descriptions').toBe(11)
})

test('family page: the picture and a button open the family in 3D', async ({ page }) => {
  await page.goto(go('families/adaptor/'), { waitUntil: 'networkidle' })
  await expect(page.locator('header .btn-row').getByRole('link', { name: 'View in 3D' })).toHaveAttribute('href', /\/3d\/\?f=adaptor$/)
  await expect(page.locator('.family-showcase-art')).toHaveAttribute('href', /\/3d\/\?p=/)
  await expect(page.locator('.family-showcase').getByRole('link', { name: 'View in 3D' })).toHaveAttribute('href', /\/3d\/\?p=/)
  await expect(page.getByRole('link', { name: '90 of 90' })).toHaveAttribute('href', /\/3d\/\?f=adaptor$/)
})

test('catalogue: every card and every row carries a 3D control, and the old filter is gone', async ({ page }) => {
  await page.goto(go('catalogue/?f=jic-nut'), { waitUntil: 'networkidle' })
  await expect(page.locator('.result-line')).toContainText('Showing 17 of 280')
  const cards = page.locator('a.pcard[href*="/products/"]')
  await expect(cards).toHaveCount(17)
  const controls = page.locator('a.pcard-3d')
  await expect(controls).toHaveCount(17)
  await expect(controls.first()).toHaveAttribute('href', /\/products\/nut-02-bspp\/\?view=3d$/)
  await expect(controls.first()).toHaveAttribute('aria-label', '3D model of NUT-02-BSPP')
  // one control per card, and the card itself still goes to the product page
  await expect(page.locator('.pcard-row').first().locator('a')).toHaveCount(2)
  await expect(page.getByText(' · 3D')).toHaveCount(0)
  if (test.info().project.name !== 'mobile') {
    await expect(page.locator('table.tbl thead th.col-3d')).toHaveText('3D')
    await expect(page.locator('table.tbl a.tbl-3d')).toHaveCount(17)
  }
  await expect(page.getByRole('checkbox', { name: /Interactive 3D model/ })).toHaveCount(0)
  // the control ends on a drawn model (the cards are the list on a phone, the table from tablet width up)
  test.slow()
  await page.locator('a.pcard-3d:visible, a.tbl-3d:visible').first().click()
  await expect(page).toHaveURL(/\/products\/nut-02-bspp\/\?view=3d$/)
  await drawn(page)
})

test('decoder and configurator offer the model of the part they land on', async ({ page }) => {
  await page.goto(go('decoder/?q=NUT-04-UNF'), { waitUntil: 'networkidle' })
  await expect(page.locator('a.pcard-3d')).toHaveAttribute('href', /\/3d\/\?p=nut-04-unf$/)
  // the configurator shows the family's first part until the visitor chooses
  await page.goto(go('configure/?f=adaptor'), { waitUntil: 'networkidle' })
  await expect(page.getByRole('link', { name: 'View this part in 3D' })).toHaveAttribute('href', /\/3d\/\?p=/)
})

test('the catalogue table with its 3D column still fits beside the filters', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the table is shown from tablet width up')
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(go('catalogue/'), { waitUntil: 'networkidle' })
    const fits = await page.evaluate(() => {
      const wrap = document.querySelector('.tbl-wrap')!
      const table = document.querySelector('table.tbl')!
      // the page must not scroll sideways, nor the table beyond a sub-pixel rounding of its last column
      return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, table: table.scrollWidth - wrap.clientWidth > 1 }
    })
    expect(fits, `${width}px: no sideways scrolling of the page`).toEqual({ page: 0, table: false })
  }
})

test('no page errors on the 3D page', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(go('3d/'), { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  expect(errors).toEqual([])
})

test('no figure on a family page and no row of the thread chart is left blank', async ({ page }) => {
  for (const slug of ['pipe-nipple', 'adaptor', 'jic-nut', 'steel-tube-end']) {
    await page.goto(go(`families/${slug}/`), { waitUntil: 'networkidle' })
    const blank = await page.locator('.stats-grid > div').evaluateAll((ds) => ds.filter((d) => !(d.querySelector('p')?.textContent ?? '').trim()).map((d) => d.querySelector('.eyebrow')?.textContent))
    expect(blank, slug).toEqual([])
  }
  await page.goto(go('reference/'), { waitUntil: 'networkidle' })
  const blankRows = await page.locator('main table tbody tr').evaluateAll((rows) => rows.filter((r) => [...r.children].some((c) => !(c.textContent ?? '').trim())).length)
  expect(blankRows).toBe(0)
})
