/**
 * Lighthouse on the three page types the quality bar names, on a phone (Lighthouse's own mobile
 * emulation): the home page, a family page and a product page. Scores are measured, never assumed.
 *
 * Usage:  npm run lighthouse                       builds if needed, serves dist/, measures
 *         node scripts/lighthouse.mjs               the preview server must already be running
 *         NRB_LIGHTHOUSE_MIN=95                     the bar each score must reach (95 is the default)
 *         NRB_LIGHTHOUSE_RUNS=3                     measured runs per page; the lowest score is reported
 *         NRB_LIGHTHOUSE_WARMUP=0                   skip the uncounted warm-up load of each page
 *         CHROME_PATH=C:/path/to/chrome.exe         the browser to measure with
 *
 * Method. Each page is loaded once uncounted (the first load of a page after a build is slow for
 * reasons that are not the page's: cold files, a freshly started browser), then RUNS times. Every
 * category is reported at its lowest score over the measured runs, so a pass cannot come from a lucky
 * run. Reports: reports/lighthouse/<page>-<run>.json and summary.json
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import lighthouse from 'lighthouse'
import { Launcher } from 'chrome-launcher'
import config from '../site.config.ts'

const MIN = Number(process.env.NRB_LIGHTHOUSE_MIN ?? 95)
const RUNS = Number(process.env.NRB_LIGHTHOUSE_RUNS ?? 3)
const WARM_UP = process.env.NRB_LIGHTHOUSE_WARMUP !== '0'
const BASE = config.basePath
const PORT = 4173
const ORIGIN = `http://localhost:${PORT}`
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(root, 'reports', 'lighthouse')

const PAGES = [
  { name: 'home', url: `${ORIGIN}${BASE}` },
  { name: 'family', url: `${ORIGIN}${BASE}families/adaptor/` },
  { name: 'product', url: `${ORIGIN}${BASE}products/adpt-12mp-16mpm/` },
]
const CATEGORIES = ['performance', 'accessibility', 'best-practices']
const score = (report, category) => Math.round((report.categories[category]?.score ?? 0) * 100)

function run(command, args) {
  return new Promise((done, reject) => {
    const child = spawn(command, args, { cwd: root, shell: process.platform === 'win32', stdio: 'ignore' })
    child.on('exit', (code) => (code === 0 ? done() : reject(new Error(`${command} exited with ${code}`))))
  })
}

async function serverIsUp() {
  try {
    return (await fetch(`${ORIGIN}${BASE}`).then((r) => r.status)) === 200
  } catch {
    return false
  }
}

if (!(await serverIsUp())) {
  if (!existsSync(path.join(root, 'dist', 'index.html'))) {
    process.stdout.write('lighthouse: building the site first…\n')
    await run('npm', ['run', 'build'])
  }
  spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, shell: process.platform === 'win32', stdio: 'ignore', detached: true }).unref()
  for (let i = 0; i < 60 && !(await serverIsUp()); i++) await new Promise((resolve) => setTimeout(resolve, 500))
  if (!(await serverIsUp())) throw new Error('the preview server did not start')
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

// The browser Lighthouse measures with: Chrome if this machine has it, else whichever it finds itself.
const chromePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p))
const chrome = new Launcher({ chromeFlags: ['--headless=new', '--no-sandbox'], ...(chromePath ? { chromePath } : {}) })
await chrome.launch()

const summary = []
try {
  for (const page of PAGES) {
    const lowest = Object.fromEntries(CATEGORIES.map((c) => [c, 100]))
    const reports = []
    const loads = RUNS + (WARM_UP ? 1 : 0)
    for (let load = 1; load <= loads; load++) {
      const flags = { port: chrome.port, output: 'json', onlyCategories: CATEGORIES, logLevel: 'error', maxWaitForLoad: 90_000 }
      const result = await lighthouse(page.url, flags)
      const report = JSON.parse(result.report)
      const shown = CATEGORIES.map((c) => `${c} ${score(report, c)}`).join('  ')
      if (WARM_UP && load === 1) {
        writeFileSync(path.join(out, `${page.name}-warmup.json`), result.report)
        process.stdout.write(`lighthouse: ${page.name.padEnd(8)} warm-up  ${shown}  (not counted)\n`)
        continue
      }
      const run = load - (WARM_UP ? 1 : 0)
      reports.push(report)
      for (const c of CATEGORIES) lowest[c] = Math.min(lowest[c], score(report, c))
      writeFileSync(path.join(out, `${page.name}-${run}.json`), result.report)
      process.stdout.write(`lighthouse: ${page.name.padEnd(8)} run ${run}     ${shown}\n`)
    }
    // what keeps a score from 100: every weighted audit of the three categories that did not pass in any measured run
    const weighted = new Map()
    for (const c of CATEGORIES) for (const ref of reports[0].categories[c]?.auditRefs ?? []) if (ref.weight > 0) weighted.set(ref.id, ref.weight)
    const seen = new Map()
    for (const report of reports) {
      for (const audit of Object.values(report.audits)) {
        if (!weighted.has(audit.id) || audit.score === null || audit.score >= 1 || seen.has(audit.id)) continue
        seen.set(audit.id, { id: audit.id, title: audit.title, score: audit.score, display: audit.displayValue ?? '' })
      }
    }
    const failedAudits = [...seen.values()].sort((a, b) => (a.score ?? 0) - (b.score ?? 0))
    summary.push({ page: page.name, url: page.url, ...lowest, passed: CATEGORIES.every((c) => lowest[c] >= MIN), failedAudits })
  }
} finally {
  await chrome.kill()
}

writeFileSync(path.join(out, 'summary.json'), JSON.stringify({ measuredAt: new Date().toISOString(), method: WARM_UP ? `lowest of ${RUNS} measured runs after one uncounted warm-up load` : `lowest of ${RUNS} runs`, pages: summary }, null, 2))
process.stdout.write(`\nLighthouse, mobile${WARM_UP ? `, lowest of ${RUNS} measured runs after one uncounted warm-up load` : `, lowest of ${RUNS} runs`} (bar: ${MIN})\n`)
for (const s of summary) {
  process.stdout.write(`  ${s.page.padEnd(8)} performance ${String(s.performance).padStart(3)}   accessibility ${String(s.accessibility).padStart(3)}   best practices ${String(s['best-practices']).padStart(3)}   ${s.passed ? 'PASS' : 'BELOW THE BAR'}\n`)
  for (const a of s.failedAudits) {
    const state = a.score === 0 ? 'FAIL' : 'warn'
    const shown = a.display ? ' (' + a.display + ')' : ''
    process.stdout.write('      ' + state + '  ' + a.id + ': ' + a.title + shown + '\n')
  }
}
process.exitCode = summary.every((s) => s.passed) ? 0 : 1

