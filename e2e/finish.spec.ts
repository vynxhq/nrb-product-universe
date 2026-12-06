import { expect, test } from '@playwright/test'
import config from '../site.config'

/** Finish: mobile-first layout, keyboard and touch, themes, units, the 3D viewer, and working offline. */

const BASE = config.basePath
const go = (path: string) => `${BASE}${path}`

test('dark is the default and the choice of theme is remembered', async ({ page }) => {
  await page.goto(go(''), { waitUntil: 'networkidle' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  // remembered on the next page and after a reload
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('a theme in the link is honoured', async ({ page }) => {
  await page.goto(go('catalogue/?theme=light'), { waitUntil: 'networkidle' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('units switch between inches and millimetres everywhere and are remembered', async ({ page }) => {
  await page.goto(go('products/adpt-12mp-16mpm/'), { waitUntil: 'networkidle' })
  await expect(page.locator('.facts')).toContainText('1 3/8"')
  await page.locator('.unit-toggle button', { hasText: /^mm$/ }).click()
  await expect(page.locator('.facts').getByText('34.92 mm').first()).toBeVisible()
  await expect(page.locator('.facts')).toContainText('1,379 bar')
  expect(page.url()).toContain('u=mm')
  // the drawing's callouts follow
  await expect(page.locator('section[aria-labelledby="drawing-h"] svg[role="img"]')).toContainText('95.25 mm')
  // remembered on another page, and carried in the link
  await page.getByRole('navigation', { name: 'Main' }).first().getByRole('link', { name: 'Catalogue' }).click()
  await expect(page.locator('.unit-toggle button', { hasText: /^mm$/ })).toHaveAttribute('aria-pressed', 'true')
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.locator('.unit-toggle button', { hasText: /^mm$/ })).toHaveAttribute('aria-pressed', 'true')
})

test('the header shows the request count and empties with the list', async ({ page }) => {
  await page.goto(go('products/adpt-4mp-6mpm/'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Add to request' }).click()
  await expect(page.locator('.cart-count')).toHaveText('1')
  await page.getByRole('link', { name: /Request list, 1 lines?/ }).click()
  await expect(page).toHaveURL(/request\//)
  await page.getByRole('button', { name: 'Clear list' }).click()
  await expect(page.locator('.cart-count')).toHaveCount(0)
})

test('a line added on a product page is taken off on the same page', async ({ page }) => {
  await page.goto(go('products/adpt-4mp-6mpm/'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Add to request' }).click()
  await expect(page.locator('.cart-count')).toHaveText('1')
  await page.getByRole('button', { name: 'Remove ADPT 4MP-6MPM from the request list' }).click()
  await expect(page.locator('.cart-count')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Remove ADPT 4MP-6MPM from the request list' })).toHaveCount(0)
})

test('a compatible part in the list is added and taken off with the same button', async ({ page }) => {
  await page.goto(go('products/adpt-12mp-16mpm/'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Add NUT-12-BSPP to the request list' }).click()
  await expect(page.locator('.cart-count')).toHaveText('1')
  await page.getByRole('button', { name: 'Remove NUT-12-BSPP from the request list' }).click()
  await expect(page.locator('.cart-count')).toHaveCount(0)
})

test('the layout also holds at 320 px, the narrowest phone', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'checked once')
  const context = await browser.newContext({ viewport: { width: 320, height: 640 }, baseURL: 'http://localhost:4173', serviceWorkers: 'block' })
  const page = await context.newPage()
  for (const path of ['', 'catalogue/', 'products/adpt-12mp-16mpm/', 'configure/?f=adaptor', 'request/', 'decoder/?q=ADPT%209NF-16HPM', 'reference/']) {
    await page.goto(go(path), { waitUntil: 'networkidle' })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, path).toBeLessThanOrEqual(1)
  }
  await context.close()
})

test('keyboard: skip link, focus, and the search box', async ({ page }) => {
  await page.goto(go(''), { waitUntil: 'networkidle' })
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()
  // tab on to the search and use it (a search box with suggestions is a combobox)
  const search = page.getByRole('combobox', { name: 'Search the catalogue' })
  await search.focus()
  await search.fill('NUT-04-UNF')
  await expect(page.getByRole('listbox', { name: 'Matching part numbers' })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/catalogue\/?\?q=NUT-04-UNF/)
})

test('reduced motion is respected', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', baseURL: 'http://localhost:4173' })
  const page = await context.newPage()
  await page.goto(go(''), { waitUntil: 'networkidle' })
  const seconds = await page.evaluate(() => {
    const el = document.querySelector('.fade-in') ?? document.body
    return getComputedStyle(el).animationDuration
  })
  expect(parseFloat(seconds)).toBeLessThan(0.01)
  await context.close()
})

test('a touch target is large enough on a phone', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'a phone concern')
  await page.goto(go('products/adpt-12mp-16mpm/'), { waitUntil: 'networkidle' })
  const small = await page.evaluate(() =>
    // links inside a line of text are exempt from a minimum size (WCAG 2.2, 2.5.8); controls and stand-alone links are not
    [...document.querySelectorAll('main a, main button')]
      .filter((el) => !el.closest('p, .small.muted, .prose, .result-line, .callout, dd'))
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => ({ text: (el.textContent ?? '').trim().slice(0, 40), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) }))
      .filter((x) => x.h < 32 || x.w < 32)
      .filter((x) => !/^(in|mm)$/.test(x.text)),
  )
  expect(small).toEqual([])
})

test('the 3D model loads only when the visitor asks for it', async ({ page }) => {
  let models = 0
  page.on('request', (r) => r.url().endsWith('.glb') && models++)
  await page.goto(go('products/adpt-12mp-16mpm/'), { waitUntil: 'networkidle' })
  await expect(page.locator('.stage-poster svg[role="img"]').first()).toBeVisible()
  expect(models, 'no 3D download for a page that is only read').toBe(0)

  // scrolling and moving the pointer over the page must not download anything
  await page.mouse.move(200, 300)
  await page.mouse.wheel(0, 300)
  await page.waitForTimeout(800)
  expect(models, 'no 3D download for scrolling').toBe(0)
  await page.getByRole('button', { name: 'View in 3D' }).click()
  await expect(page.locator('.stage-canvas canvas[data-ready="true"]'), 'the model is drawn').toHaveCount(1, { timeout: 30_000 })
  expect(models).toBe(1)
  await expect(page.locator('.stage-tag')).toContainText('Interactive 3D')
})

test('the 3D view answers its controls', async ({ page }) => {
  await page.goto(go('products/adpt-12mp-16mpm/'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'View in 3D' }).click()
  await page.waitForFunction(() => document.querySelector('.stage-canvas canvas')?.getAttribute('data-ready') === 'true', null, { timeout: 30_000 })

  await page.getByRole('button', { name: 'X-ray' }).click()
  await expect(page.getByRole('button', { name: 'X-ray' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Explode' }).click()
  await expect(page.getByRole('button', { name: 'Explode' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.stage-tag')).toContainText('Exploded')
  // the view is drawn again for the exploded model: a new canvas, marked ready
  await expect(page.locator('.stage-canvas canvas[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
  await page.getByRole('button', { name: 'Explode' }).click()
  await expect(page.locator('.stage-tag')).not.toContainText('Exploded')
  await expect(page.locator('.stage-tag')).toContainText('Interactive 3D', { timeout: 30_000 })

  // the view is reachable by Tab and the arrows turn the part without scrolling the page
  const viewer = page.locator('.stage-canvas .viewer')
  await expect(viewer).toHaveAttribute('tabindex', '0')
  // the first second after the view appears the browser is busy compiling the 3D shaders; wait until it is free
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 1200)))))
  // focused the way the browser's own focus() does, as Tab does
  await viewer.evaluate((el) => el.focus())
  await expect(viewer).toBeFocused()
  const before = await page.evaluate(() => window.scrollY)
  await page.keyboard.press('ArrowLeft')
  await expect(viewer).toBeFocused()
  expect(await page.evaluate(() => window.scrollY)).toBe(before)

  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(page.locator('.stage-canvas canvas[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })

  // life size closes the other views
  await page.getByRole('button', { name: 'Life size' }).first().click()
  await expect(page.locator('.stage-tag')).toContainText('Life size')
})

test('every family has a 3D model, and a button on the picture starts it', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'checked once')
  const data = await (await page.request.get(`${go('')}data/index.json`)).json()
  const families = data.families.map((f: { slug: string }) => f.slug)
  // one product from every family, read from the published index
  const rows = (data.products as unknown[][]).filter((r) => r[12] === 1)
  expect(rows.length, 'configurations with a 3D model').toBe((data.products as unknown[]).length)
  for (const slug of families) {
    const id = String(rows.find((r) => r[2] === slug)![0])
    await page.goto(`${go('')}products/${id}/`, { waitUntil: 'networkidle' })
    await expect(page.getByRole('button', { name: 'View in 3D' }), slug).toBeVisible()
  }
  // a round part shows circles at its end, not a hexagon
  await page.goto(go('products/p-nipp-6hp-l-up-to-60k/'), { waitUntil: 'networkidle' })
  await expect(page.locator('.stage-poster svg[role="img"] polygon')).toHaveCount(0)
})

test('the catalogue works offline once it has been opened', async ({ browser }) => {
  test.slow()
  const context = await browser.newContext({ baseURL: 'http://localhost:4173', serviceWorkers: 'allow' })
  const page = await context.newPage()
  await page.goto(go('products/nut-04-unf/'), { waitUntil: 'networkidle' })
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.ready.then(() => true)), { timeout: 30_000 }).toBe(true)
  // from here on the worker is in charge of this page: what is opened now is what it keeps a copy of
  await page.goto(go('catalogue/'), { waitUntil: 'networkidle' })
  await page.goto(go('products/nut-04-unf/'), { waitUntil: 'networkidle' })
  const cached = (url: string) => page.evaluate(async (u) => caches.open((await caches.keys())[0]!).then((cache) => cache.match(u)).then(Boolean), url)
  await expect.poll(() => cached(page.url()), { timeout: 15_000 }).toBe(true)

  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1')).toContainText('NUT-04-UNF')
  await expect(page.getByRole('heading', { name: 'Specification' })).toBeVisible()
  // the page is still a working page: its controls answer without a connection
  await page.getByRole('button', { name: 'Add to request' }).click()
  await expect(page.getByRole('link', { name: /Request list, 1 lines?/ })).toBeVisible()
  // a page that was never opened has a plain answer
  await page.goto(go('families/pipe-nipple/'), { waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1')).toContainText(/Pipe Nipple|offline/i)
  await context.close()
})

test('the service worker is registered from the site itself', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://localhost:4173', serviceWorkers: 'allow' })
  const page = await context.newPage()
  await page.goto(go(''), { waitUntil: 'networkidle' })
  const scope = await page.evaluate(() => navigator.serviceWorker.ready.then((r) => r.scope))
  expect(scope).toBe(`http://localhost:4173${BASE}`)
  await context.close()
})
