import { expect, test } from '@playwright/test'
import config from '../site.config'

/** Enquire: the multi-line request, the email and WhatsApp links, the PDF, the QR code and the shared link. */

const BASE = config.basePath
const go = (path: string) => `${BASE}${path}`

test.beforeEach(async ({ page }) => {
  await page.goto(go('products/adpt-4mp-6mpm/'), { waitUntil: 'networkidle' })
  await page.getByRole('combobox', { name: 'Material' }).selectOption('SS316L')
  await page.getByRole('button', { name: 'One more' }).click()
  await page.getByRole('button', { name: 'One more' }).click()
  await page.getByRole('button', { name: 'Add to request' }).click()
  await page.goto(go('products/nut-04-unf/'), { waitUntil: 'networkidle' })
  await page.getByRole('spinbutton', { name: 'Quantity' }).fill('100')
  await page.getByRole('button', { name: 'Add to request' }).click()
})

test('several lines in one request, editable and removable', async ({ page }) => {
  await page.goto(go('request/'), { waitUntil: 'networkidle' })
  await expect(page.locator('.line')).toHaveCount(2)
  await expect(page.getByText('2 lines, 103 pieces.')).toBeVisible()

  await page.getByRole('button', { name: 'Remove NUT-04-UNF from the request' }).click()
  await expect(page.locator('.line')).toHaveCount(1)
  await expect(page.getByText('1 line, 3 pieces.')).toBeVisible()

  await page.getByRole('spinbutton', { name: 'Quantity of ADPT 4MP-6MPM' }).fill('12')
  await expect(page.getByText('1 line, 12 pieces.')).toBeVisible()
  await page.getByRole('combobox', { name: 'Material for ADPT 4MP-6MPM' }).selectOption('')
  await expect(page.getByRole('spinbutton', { name: 'Quantity of ADPT 4MP-6MPM' })).toHaveValue('12')
})

test('the request text is complete and shown before anything is sent', async ({ page }) => {
  await page.goto(go('request/'), { waitUntil: 'networkidle' })
  await page.getByRole('textbox', { name: 'Name' }).fill('Asha Rao')
  await page.getByRole('textbox', { name: 'Company' }).fill('Acme Pumps')
  await page.getByRole('textbox', { name: 'Country' }).fill('India')
  await page.getByRole('textbox', { name: 'Message for NRB' }).fill('Needed by March.')
  const summary = page.locator('pre.summary')
  await expect(summary).toContainText('1. ADPT 4MP-6MPM — 1/4" MP × 3/8" MPM — Adaptor — SS316L — qty 3')
  await expect(summary).toContainText('2. NUT-04-UNF — 1/4" — JIC Nut — material: any — qty 100')
  await expect(summary).toContainText('Name: Asha Rao')
  await expect(summary).toContainText('Message: Needed by March.')
  await expect(summary).toContainText('Source: ')
  await expect(summary).toContainText('Please quote price, availability and delivery.')
  // where it came from, without anything personal
  expect(await summary.textContent()).toContain('/products/adpt-4mp-6mpm/')
})

test('one click opens the mail app with the whole request', async ({ page }) => {
  await page.goto(go('request/'), { waitUntil: 'networkidle' })
  await page.getByRole('textbox', { name: 'Name' }).fill('Asha Rao')
  const link = page.getByRole('link', { name: 'Send by email' })
  const href = (await link.getAttribute('href'))!
  expect(href.startsWith('mailto:zehra@nrbhydro.com?subject=')).toBe(true)
  const decoded = decodeURIComponent(href)
  expect(decoded).toContain('Product enquiry from the NRB HYDRAULICS catalogue (2 items)')
  expect(decoded.replace(/\r\n/g, '\n')).toContain('1. ADPT 4MP-6MPM — 1/4" MP × 3/8" MPM — Adaptor — SS316L — qty 3')
  expect(decoded.replace(/\r\n/g, '\n')).toContain('Name: Asha Rao')
  expect(decoded.replace(/\r\n/g, '\n')).toContain('Source: ')
})

test('one click opens WhatsApp with the whole request', async ({ page }) => {
  await page.goto(go('request/'), { waitUntil: 'networkidle' })
  const href = (await page.getByRole('link', { name: 'Send by WhatsApp' }).getAttribute('href'))!
  expect(href.startsWith('https://wa.me/919320430030?text=')).toBe(true)
  const text = decodeURIComponent(href.split('?text=')[1]!)
  expect(text).toContain('1. ADPT 4MP-6MPM — 1/4" MP × 3/8" MPM — Adaptor — SS316L — qty 3')
  expect(text).toContain('2. NUT-04-UNF')
  // WhatsApp takes plain newlines, not the CRLF an email client expects
  expect(text).not.toContain('\r')
})

test('the request can be copied as text', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard permission is granted below for Chromium')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto(go('request/'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Copy the request' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('1. ADPT 4MP-6MPM')
})

test('the request downloads as a PDF', async ({ page }) => {
  await page.goto(go('request/'), { waitUntil: 'networkidle' })
  const waiting = page.waitForEvent('download', { timeout: 30_000 })
  await page.getByRole('button', { name: 'Download PDF' }).click()
  const download = await waiting
  expect(download.suggestedFilename()).toBe('NRB-request.pdf')
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream!) chunks.push(chunk as Buffer)
  const file = Buffer.concat(chunks)
  expect(file.subarray(0, 5).toString()).toBe('%PDF-')
  expect(file.length).toBeGreaterThan(5_000)
})

test('a QR code is drawn to carry the list to a phone', async ({ page }) => {
  await page.goto(go('request/'), { waitUntil: 'networkidle' })
  await expect(page.locator('.qr-box svg').first()).toHaveCount(1)
  await expect(page.getByRole('img', { name: 'QR code that opens this request list' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy link' }).first()).toBeVisible()
})

test('a shared link rebuilds the list on another device', async ({ page, browser }) => {
  // a shared link lists its lines as product id, material and quantity: ?l=<id>~<material>~<qty>,...
  const other = await browser.newPage()
  await other.goto(go('request/?l=adpt-9nf-16hpm~~4,nut-04-unf~Brass~50'), { waitUntil: 'networkidle' })
  await expect(other.locator('.line')).toHaveCount(2)
  await expect(other.locator('.line').filter({ hasText: 'ADPT 9NF-16HPM' })).toBeVisible()
  await expect(other.locator('.line').filter({ hasText: 'NUT-04-UNF' })).toContainText('Brass')
  // the link is used once: the address bar no longer carries the list
  expect(other.url()).not.toContain('l=')
  await other.close()

  await page.goto(go('request/?add=adpt-9nf-16hpm'), { waitUntil: 'networkidle' })
  await expect(page.locator('.line')).toHaveCount(3)
  await expect(page.locator('.line').filter({ hasText: 'ADPT 9NF-16HPM' })).toBeVisible()
  expect(page.url()).not.toContain('add=')
})

test('part numbers pasted as a list are added, and the ones not recognised are named', async ({ page }) => {
  await page.goto(go('request/'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Clear list' }).click()
  await page.getByRole('textbox', { name: 'Paste part numbers, one per line' }).fill('ADPT 9NF-16HPM\nnut-04-unf\nNOT-A-PART')
  await page.getByRole('button', { name: 'Add these' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'added' })).toContainText('2 added. Not recognised: NOT-A-PART')
  await expect(page.locator('.line')).toHaveCount(2)
})

test('an empty list says what to do, with working buttons', async ({ page }) => {
  await page.goto(go('request/'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Clear list' }).click()
  await expect(page.getByRole('heading', { name: 'The request list is empty' })).toBeVisible()
  await page.getByRole('link', { name: 'Configure' }).first().click()
  await expect(page).toHaveURL(/configure/)
})

test('nothing is sent anywhere until a send button is pressed', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  await page.goto(go('products/adpt-4mp-6mpm/'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Add to request' }).click()
  await page.goto(go('request/'), { waitUntil: 'networkidle' })
  await page.getByRole('textbox', { name: 'Name' }).fill('Asha Rao')
  await page.waitForTimeout(500)
  const outside = requests.filter((u) => !u.startsWith('http://localhost'))
  expect(outside).toEqual([])
})

test('a product downloads as a one-page datasheet', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'checked once')
  await page.goto(go('products/adpt-12mp-16mpm/'), { waitUntil: 'networkidle' })
  const waiting = page.waitForEvent('download', { timeout: 30_000 })
  await page.getByRole('button', { name: 'Download datasheet (PDF)' }).click()
  const download = await waiting
  expect(download.suggestedFilename()).toBe('NRB-ADPT-12MP-16MPM-datasheet.pdf')
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream!) chunks.push(chunk as Buffer)
  const file = Buffer.concat(chunks)
  expect(file.subarray(0, 5).toString()).toBe('%PDF-')
  expect(file.length).toBeGreaterThan(5_000)
})
