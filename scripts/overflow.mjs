import { chromium } from '@playwright/test'
const base = 'http://localhost:4173/nrb-webapp/'
const browser = await chromium.launch()
for (const width of [360, 320]) {
  const page = await browser.newPage({ viewport: { width, height: 740 } })
  for (const u of process.argv.slice(2)) {
    await page.goto(base + u, { waitUntil: 'networkidle' })
    const out = await page.evaluate(() => {
      const cw = document.documentElement.clientWidth
      return [...document.querySelectorAll('body *')].filter((el) => { const r = el.getBoundingClientRect(); return r.right > cw + 1 && r.width > 0 }).slice(0, 5).map((el) => `${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).slice(0, 30)} w=${Math.round(el.getBoundingClientRect().width)} r=${Math.round(el.getBoundingClientRect().right)}`)
    })
    const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    console.log(width, u, 'overflow', o, out.join(' | '))
  }
  await page.close()
}
await browser.close()
