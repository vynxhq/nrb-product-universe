/**
 * Production build.
 *   1. Client build with Vite (JavaScript, CSS, fonts, models, data).
 *   2. A server build of the same app.
 *   3. Every route rendered to its own HTML file, so a link to any of the 280 products opens
 *      without a server and loads without JavaScript.
 *
 * Base path comes from site.config.ts, so the result works under /<repository>/ on GitHub Pages
 * or at a domain root.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'
import config from '../site.config.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const serverDir = path.join(root, '.prerender')
const started = Date.now()
// NRB_DEBUG=1 builds React in development mode, so hydration problems name the mismatching element
const debug = Boolean(process.env.NRB_DEBUG)
const debugBuild = { minify: !debug }
const debugTop = debug ? { define: { 'process.env.NODE_ENV': JSON.stringify('development') } } : {}

process.stdout.write('build: client…\n')
await build({ root, logLevel: 'warn', ...debugTop, build: debugBuild })

process.stdout.write('build: server render…\n')
await build({
  root,
  logLevel: 'warn',
  build: {
    ssr: 'src/entry.prerender.tsx',
    outDir: '.prerender',
    emptyOutDir: true,
    copyPublicDir: false,
    minify: false,
    rollupOptions: { output: { format: 'es', entryFileNames: 'render.mjs' } },
  },
})

const { render } = await import(`${pathToFileURL(serverDir).href}/render.mjs`)
const template = readFileSync(path.join(dist, 'index.html'), 'utf8')
const index = JSON.parse(readFileSync(path.join(dist, 'data', 'index.json'), 'utf8'))

const routes = [
  { path: '/', file: 'index.html' },
  ...['catalogue', '3d', 'decoder', 'configure', 'request', 'reference', 'find', 'review', 'offline'].map((r) => ({ path: `/${r}`, file: `${r}/index.html` })),
  ...index.families.map((f) => ({ path: `/families/${f.slug}`, file: `families/${f.slug}/index.html` })),
  ...index.products.map((row) => ({ path: `/products/${row[0]}`, file: `products/${row[0]}/index.html` })),
  { path: '/this-page-does-not-exist', file: '404.html' },
]

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

for (const route of routes) {
  const page = render(route.path)

  let html = template
    .replace('<div id="root"></div>', () => {
      const inline = page.inline
        ? `<script type="application/json" id="nrb-product-data">${JSON.stringify(page.inline).replace(/</g, '\\u003c')}</script>\n    `
        : ''
      return `<div id="root">${page.html}</div>\n    ${inline}`
    })
    .replace(/<title>.*?<\/title>/, () => `<title>${escapeHtml(page.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, () => `<meta name="description" content="${escapeHtml(page.description)}" />`)
  html = html.replace('<div id="root">', () => `<div id="root" data-path="${route.path}">`)
  if (page.inline) {
    // per-product social card facts; the page itself stays out of search engines while staging
    html = html.replace('</head>', () => `  <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: page.inline.partNumber,
      category: page.inline.family,
      brand: { '@type': 'Brand', name: config.brand },
    }).replace(/</g, '\\u003c')}</script>\n  </head>`)
  }
  const target = path.join(dist, route.file)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, html)
}

// Search engines are kept out while staging.
writeFileSync(path.join(dist, 'robots.txt'), config.noIndex ? 'User-agent: *\nDisallow: /\n' : 'User-agent: *\nAllow: /\n')

// The service worker cache is invalidated on every build.
// It is also told which files to save when it installs: the script and style every page needs (the
// entry script with what it imports directly, not the 3D and PDF files that are loaded only on request)
// and the typefaces. The rest of the site is saved as it is opened.
const assets = path.join(dist, 'assets')
const staticImports = (file, seen = new Set()) => {
  if (seen.has(file)) return seen
  seen.add(file)
  const source = readFileSync(path.join(assets, file), 'utf8')
  for (const m of source.matchAll(/from"\.\/([^"]+)"/g)) staticImports(m[1], seen)
  return seen
}
const entryScript = [...template.matchAll(/assets\/([^"']+\.js)"/g)].map((m) => m[1])[0]
const precache = [
  ...[...staticImports(entryScript)].map((file) => `./assets/${file}`),
  ...[...template.matchAll(/assets\/([^"']+\.(?:css|woff2))"/g)].map((m) => `./assets/${m[1]}`),
  ...readdirSync(assets).filter((file) => file.endsWith('.woff2')).map((file) => `./assets/${file}`),
]
const sw = readFileSync(path.join(dist, 'sw.js'), 'utf8')
  .replaceAll('__NRB_SW_VERSION__', `${config.basePath}@${Date.now()}`)
  .replaceAll('__NRB_PRECACHE__', () => JSON.stringify([...new Set(precache)]))
writeFileSync(path.join(dist, 'sw.js'), sw)
for (const file of precache) if (!existsSync(path.join(dist, file))) throw new Error(`service worker is told to save a file that does not exist: ${file}`)

rmSync(serverDir, { recursive: true, force: true })

process.stdout.write(`build: ${routes.length} pages written to dist/ in ${((Date.now() - started) / 1000).toFixed(1)} s, base path ${config.basePath}\n`)
process.stdout.write(`build: noindex ${config.noIndex ? 'on' : 'off'}, draft notice ${config.draftNotice ? 'on' : 'off'}\n`)
