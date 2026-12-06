import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const urls = process.argv.slice(2).length ? process.argv.slice(2) : ['catalogue/', 'decoder/?q=NUT-04-UNF', 'families/adaptor/', 'nothing-here/']
for (const u of urls) {
  const page = await context.newPage()
  page.on('console', (m) => console.log(u, '|', m.type(), '|', m.text().slice(0, 9000).split('\n').join(' ')))
  page.on('pageerror', (e) => console.log(u, '| PAGEERROR |', String(e.stack ?? e).slice(0, 1200)))
  await page.goto('http://localhost:4173/nrb-webapp/' + u, { waitUntil: 'networkidle' })
  await page.close()
}
await browser.close()
