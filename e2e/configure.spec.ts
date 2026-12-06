import { expect, test } from '@playwright/test'
import config from '../site.config'

/** Configure: the guided configurator, the in-range statement, and the route to a custom request. */

const BASE = config.basePath
const go = (path: string) => `${BASE}${path}`

test('each step offers only what the range has', async ({ page }) => {
  await page.goto(go('configure/'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Adaptor/ }).click()
  await expect(page).toHaveURL(/configure\/\?f=adaptor$/)
  await expect(page.getByRole('heading', { name: 'End 1' })).toBeVisible()

  // only ends that exist with a 1/4" MP first end are in range
  await page.locator('.opt-grid').nth(1).getByRole('button', { name: /1\/4" MP/ }).click()
  await expect(page).toHaveURL(/a=4MP/)
  const end2 = page.locator('.opt-grid').nth(2).getByRole('button', { name: /3\/8" MPM/ })
  await expect(end2).toContainText('1 configuration')
  await end2.click()
  await expect(page).toHaveURL(/a=4MP&b=6MPM/)
})

test('a combination in the range is stated plainly, with the product', async ({ page }) => {
  await page.goto(go('configure/?f=adaptor&a=4MP&b=6MPM'), { waitUntil: 'networkidle' })
  await expect(page.locator('.callout-ok')).toContainText("In NRB's range. Adaptor: End 1 1/4\" MP to End 2 3/8\" MPM")
  await expect(page.getByRole('link', { name: /ADPT 4MP-6MPM/ }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Details' })).toHaveAttribute('href', /products\/adpt-4mp-6mpm/)
})

test('a choice that is not made becomes a custom request that carries the choices', async ({ page }) => {
  await page.goto(go('configure/?f=adaptor'), { waitUntil: 'networkidle' })
  // pick an end 1 that leaves some ends out of range
  await page.locator('.opt-grid').nth(1).getByRole('button', { name: /1\/4" MP/ }).click()
  const outOfRange = page.locator('.opt-grid').nth(2).getByRole('button', { name: /not in range/ }).first()
  await expect(outOfRange).toBeVisible()
  await outOfRange.click()
  await expect(page).toHaveURL(/custom=1/)
  await expect(page.getByRole('heading', { name: 'Tell NRB what you need' })).toBeVisible()
  await expect(page.getByText(/Carried over from your choices: Adaptor: End 1 1\/4" MP/)).toBeVisible()
  await expect(page.getByText(/is not made .*Ask NRB/)).toBeVisible()

  await page.getByRole('button', { name: 'Add this custom line to the request' }).click()
  await expect(page.getByText('Added to the request list.')).toBeVisible()
  await page.getByRole('link', { name: 'Review and send' }).click()
  await expect(page).toHaveURL(/request\//)
  await expect(page.locator('.line')).toHaveCount(1)
  await expect(page.locator('.line .badge').filter({ hasText: 'custom' })).toBeVisible()
})

test('the custom request button opens the free form', async ({ page }) => {
  await page.goto(go('configure/?f=adaptor'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Something else: custom request' }).click()
  await expect(page).toHaveURL(/custom=1/)
  await expect(page.getByRole('heading', { name: 'Tell NRB what you need' })).toBeVisible()
  // and a link with the switch in it opens the form without any family chosen
  await page.goto(go('configure/?custom=1'), { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: 'Tell NRB what you need' })).toBeVisible()
})

test('an unavailable choice cannot be picked as if it existed', async ({ page }) => {
  await page.goto(go('configure/?f=adaptor&a=4MP'), { waitUntil: 'networkidle' })
  const off = page.locator('.opt-grid').nth(2).locator('.opt[data-empty="true"]').first()
  await expect(off).toHaveAttribute('data-empty', 'true')
  await off.click()
  // it is a route to a custom request, never a selected configuration
  await expect(page).toHaveURL(/custom=1/)
})

test('material and quantity travel with the line', async ({ page }) => {
  await page.goto(go('configure/?f=adaptor&a=4MP&b=6MPM'), { waitUntil: 'networkidle' })
  await page.locator('.chip-row[aria-label="Material"]').getByRole('button', { name: 'SS316L' }).click()
  await expect(page).toHaveURL(/m=SS316L/)
  await page.getByRole('button', { name: 'One more' }).click()
  await expect(page).toHaveURL(/q=2/)
  await page.locator('aside').getByRole('button', { name: 'Add to request' }).click()
  await page.locator('aside').getByRole('link', { name: 'Review the request list' }).click()
  await expect(page.locator('.line')).toHaveCount(1)
  await expect(page.locator('.line')).toContainText('ADPT 4MP-6MPM')
  await expect(page.locator('.line')).toContainText('SS316L')
  await expect(page.getByRole('spinbutton', { name: 'Quantity of ADPT 4MP-6MPM' })).toHaveValue('2')
})

test('every family can be configured', async ({ page }) => {
  test.slow()
  await page.goto(go('configure/'), { waitUntil: 'networkidle' })
  const families = page.locator('.opt-grid').first().locator('.opt')
  expect(await families.count()).toBe(11)
  for (let i = 0; i < 11; i++) {
    await page.goto(go('configure/'), { waitUntil: 'networkidle' })
    await page.locator('.opt-grid').first().locator('.opt').nth(i).click()
    await expect(page.locator('.step').nth(1)).toBeVisible()
    // the first choice of step two is in range and leads to a second list
    await page.locator('.opt-grid').nth(1).locator('.opt:not([data-empty="true"])').first().click()
    await expect(page.locator('.opt-grid').nth(2).locator('.opt:not([data-empty="true"])').first()).toBeVisible()
  }
})

test('a shared configurator link reproduces the configuration', async ({ page }) => {
  await page.goto(go('configure/?f=jic-nut&a=4&b=7%2F16%22-20+UNF'), { waitUntil: 'networkidle' })
  await expect(page.locator('.callout-ok')).toBeVisible()
  await expect(page.getByRole('link', { name: /NUT-04-UNF/ }).first()).toBeVisible()
})

test('start over clears the choices', async ({ page }) => {
  await page.goto(go('configure/?f=adaptor&a=4MP&b=6MPM'), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(page).toHaveURL(/configure\/?$/)
  await expect(page.locator('.callout-ok')).toHaveCount(0)
})
