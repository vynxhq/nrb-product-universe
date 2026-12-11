import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { App } from './app/App'
import { PrefsProvider } from './lib/prefs'
import { brandTitle } from './lib/meta'
import { byId, familyBySlug, products } from './lib/products'
import { loadAllProducts, provideSsrProducts, ssrProduct } from './lib/productData'
import type { Product } from './lib/types'

/**
 * Build-time rendering. The build script calls render() for every route and writes the HTML to disk,
 * so each product and family page is a real page that loads without JavaScript.
 */

const base = import.meta.env.BASE_URL
const basename = base === '/' ? '' : base.replace(/\/$/, '')

const all = await loadAllProducts(products.map((p) => p.id))
provideSsrProducts(Object.fromEntries(all.map((p) => [p.id, p])))

// Most pages are loaded as their own file (see App.tsx). Their loading starts on first render and
// finishes a tick later, so each route is drawn once unseen and the whole set is left to settle
// before any page is written: a page drawn while its file is still loading would come out empty.
for (const path of ['/catalogue', '/3d', '/decoder', '/configure', '/request', '/reference', '/find', '/review', '/offline', '/not-a-page']) render(path)
await new Promise((resolve) => setTimeout(resolve, 200))

function stripBase(pathname: string): string {
  return basename && pathname.startsWith(basename) ? pathname.slice(basename.length) || '/' : pathname
}

export interface Rendered {
  html: string
  title: string
  description: string
  /** Product record to inline in the page, so it hydrates without a fetch. */
  inline: Product | null
}

function describe(path: string): { title: string; description: string; inline: Product | null } {
  const product = /^\/products\/([^/]+)\/?$/.exec(path)
  if (product) {
    const id = decodeURIComponent(product[1]!)
    const p = byId(id)
    const inline = p ? ssrProduct(p.id) : null
    return {
      title: brandTitle(p ? `${p.partNumber} · ${p.family}` : 'Product not found'),
      description: inline
        ? `${inline.partNumber}: ${inline.family}, ${inline.ends ? `${inline.ends.t1.size}" ${inline.ends.t1.code} to ${inline.ends.t2.size}" ${inline.ends.t2.code}` : inline.size}, rated ${inline.pressure.label.toLowerCase()} psi.` +
            (inline.dimensions.F ? ` Hex ${inline.dimensions.F}, length ${inline.dimensions.L}.` : '')
        : 'This product is not in the catalogue.',
      inline,
    }
  }
  const family = /^\/families\/([^/]+)\/?$/.exec(path)
  if (family) {
    const f = familyBySlug.get(decodeURIComponent(family[1]!))
    // the sample drawing is inlined so the family page hydrates without waiting for a fetch
    const sample = products.find((p) => p.familySlug === f?.slug && p.hasModel) ?? products.find((p) => p.familySlug === f?.slug)
    return {
      title: brandTitle(f ? `${f.name}: ${f.count} configurations` : 'Family not found'),
      description: f
        ? `${f.name} from NRB Hydraulics: ${f.count} configurations, with sizes, threads and pressure ratings, each with a 3D view or drawing and a one-click enquiry.`
        : 'This family is not in the catalogue.',
      inline: sample ? ssrProduct(sample.id) : null,
    }
  }
  const staticMeta: Record<string, [string, string]> = {
    '/': [
      'Cone-and-thread hydraulic fittings',
      `NRB Hydraulics catalogue: ${products.length} configurations of cone-and-thread hydraulic fittings in ${new Set(products.map((p) => p.familySlug)).size} families, with 3D views, catalogue dimensions and a one-click enquiry by email or WhatsApp.`,
    ],
    '/catalogue': ['Catalogue', `All ${products.length} configurations in NRB Hydraulics' range: adaptors, connectors, nuts, inserts, ferrules, tube ends, bends and pipe nipples, with sizes, threads, pressure ratings and materials.`],
    '/3d': ['3D models', `Every one of the ${products.length} configurations in NRB Hydraulics' range as an interactive 3D model: turn it, zoom, look inside it, pull it apart.`],
    '/decoder': ['Part-number decoder', 'Type an NRB part number such as ADPT 9NF-16HPM and read each code: item, size, connection and thread, then open the product.'],
    '/configure': ['Configurator', 'Choose family, ends, size and material step by step. Only combinations that exist in the range are offered; anything else becomes a custom request to NRB.'],
    '/request': ['Request list', 'Review the lines, add your details, and send the request to NRB by email or WhatsApp. Download it as a PDF or continue on your phone with a QR code.'],
    '/reference': ['Reference: thread chart, dash sizes, glossary', 'Thread series used across the range, the dash-size guide in inches and millimetres, and the meaning of every code in an NRB part number.'],
    '/find': ['Find by dimension', 'Start from a hex size, overall length or bore that NRB\'s catalogue publishes and see which configurations match.'],
    '/review': ['Review mode', 'For NRB validation: every open query, low-confidence parameter and unconfirmed specification, with sources.'],
    '/offline': ['Offline', 'You are offline. Pages already opened keep working.'],
  }
  const meta = staticMeta[path] ?? staticMeta['/catalogue']!
  return { title: brandTitle(meta[0]), description: meta[1], inline: null }
}

export function render(href: string): Rendered {
  // the query string is part of the view: filters, searches and configurations must render as they will hydrate
  const [pathname, search = ''] = href.split('#')
  const bare = (pathname ?? '').replace(/\/$/, '') || '/'
  const path = stripBase(bare)
  const meta = describe(path)
  // every address on the site ends in a slash, and the links in the navigation are written the same way;
  // the page is drawn at that address, or the current one would not be marked in the navigation
  const address = path === '/' ? '' : `${path}/`
  const html = renderToString(
    <StrictMode>
      <StaticRouter basename={basename} location={`${basename}${address}${search}`}>
        <PrefsProvider>
          <App />
        </PrefsProvider>
      </StaticRouter>
    </StrictMode>,
  )
  return { html, title: meta.title, description: meta.description, inline: meta.inline }
}

export { brandTitle }
