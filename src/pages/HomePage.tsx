import { Link } from 'react-router'
import { FamilyArt } from '../components/FamilyArt'
import { Icon } from '../components/Icons'
import { SearchBox } from '../components/SearchBox'
import { copyFor } from '../content/families'
import { brandTitle, usePageMeta } from '../lib/meta'
import { families, products } from '../lib/products'

const TOOLS = [
  { to: '/configure/', icon: 'sliders' as const, title: 'Configurator', text: 'Choose family, ends, size and material step by step. Only combinations that exist are offered; anything else becomes a custom request.' },
  { to: '/decoder/', icon: 'search' as const, title: 'Part-number decoder', text: 'Type a part number such as ADPT 9NF-16HPM and read each code: item, size, connection, thread.' },
  { to: '/reference/', icon: 'cube' as const, title: 'Reference', text: 'Thread chart, dash-size guide and a glossary of the codes used across the range.' },
  { to: '/find/', icon: 'list' as const, title: 'Find by dimension', text: 'Start from a hex size or an overall length and see which configurations match.' },
]

const STEPS = [
  { title: 'Find it', text: 'Browse the families, filter the catalogue, search a part number or decode one you already have.' },
  { title: 'Check it', text: 'Turn the part in 3D, read the thread and the pressure rating, and check the hex and length NRB\'s catalogue publishes.' },
  { title: 'Ask for it', text: 'Add lines to a request list and send it to NRB by email or WhatsApp with one tap. NRB replies with price and delivery.' },
]

export default function HomePage() {
  usePageMeta({
    title: brandTitle('Cone-and-thread hydraulic fittings'),
    description: `NRB Hydraulics catalogue: ${products.length} configurations of cone-and-thread hydraulic fittings in ${families.length} families, with 3D views, catalogue dimensions and a one-click enquiry by email or WhatsApp.`,
  })
  const modelled = products.filter((p) => p.hasModel).length
  // the part shown in the 3D showcase: the first one that has a rendered picture
  const showcase = products.find((p) => p.hasModel && p.thumb) ?? null
  return (
    <main id="main" tabIndex={-1} className="page">
      <section className="hero">
        <div className="hero-grid-bg" aria-hidden="true" />
        <div className="wrap hero-inner">
          <div className="stack" style={{ gap: 20 }}>
            <span className="kicker">Cone-and-thread hydraulic fittings</span>
            <h1>Find the fitting. Check the thread. Send the enquiry.</h1>
            <p className="lede">
              Every configuration in NRB's range with its full dimensions, a part you can turn in 3D, and a request that reaches NRB in one tap.
            </p>
            <SearchBox placeholder='Part number or size: ADPT 9NF-16HPM, nut-04-unf' label="Search the catalogue" />
            <div className="btn-row">
              <Link to="/catalogue/" className="btn btn-primary">
                Browse the catalogue <Icon name="chevron" size={18} />
              </Link>
              <Link to="/configure/" className="btn">
                <Icon name="sliders" size={18} /> Configure a fitting
              </Link>
            </div>
          </div>
          <div className="stack" style={{ gap: 12 }}>
            {showcase && (
              <section className="showcase" aria-labelledby="showcase-h">
                <span className="showcase-art">
                  <img src={`${import.meta.env.BASE_URL}${showcase.thumb}`} alt={`3D model of ${showcase.partNumber}, a ${showcase.family.toLowerCase()}`} width={132} height={132} decoding="async" />
                </span>
                <div>
                  <h2 id="showcase-h">See every part in 3D</h2>
                  <p>All {modelled} configurations as models you can turn, zoom and pull apart.</p>
                  <div className="btn-row">
                    <Link className="btn btn-primary btn-sm" to={`/3d/?p=${showcase.id}`}>
                      <Icon name="cube" size={16} /> Open in 3D
                    </Link>
                    <Link className="btn btn-sm" to="/3d/">
                      All {modelled} models
                    </Link>
                  </div>
                </div>
              </section>
            )}
            <div className="stat-row">
              <div className="stat">
                <span className="v">{products.length}</span>
                <span className="k">configurations</span>
              </div>
              <div className="stat">
                <span className="v">{families.length}</span>
                <span className="k">product families</span>
              </div>
              <Link className="stat stat-link" to="/3d/" aria-label={`See the ${modelled} configurations as 3D models`}>
                <span className="v">{modelled}</span>
                <span className="k">as 3D models</span>
              </Link>
            </div>
            <div className="card card-pad stack" style={{ gap: 8 }}>
              <span className="eyebrow">Try a part number</span>
              <ul className="inline-list">
                {['ADPT 9NF-16HPM', 'NUT-04-UNF', 'P.NIPP-6MP-L"', 'MC 4MP-2NM'].map((pn) => (
                  <li key={pn}>
                    <Link className="chip" to={`/decoder/?q=${encodeURIComponent(pn)}`}>
                      <span className="pn">{pn}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap stack-l" style={{ paddingTop: 40 }}>
        <section className="stack">
          <div className="toolbar">
            <div>
              <span className="eyebrow">Families</span>
              <h2>Start from what the part does</h2>
            </div>
            <div className="grow" />
            <Link to="/catalogue/" className="btn btn-sm">
              All {products.length} configurations <Icon name="chevron" size={16} />
            </Link>
          </div>
          <div className="tile-grid">
            {families.map((f) => (
              <Link key={f.slug} to={`/families/${f.slug}/`} className="tile">
                <span className="tile-glyph" data-nss>
                  <FamilyArt slug={f.slug} />
                </span>
                <span>
                  <h3>{f.name}</h3>
                  <p>{copyFor(f).summary}</p>,                  
                  <p>{copyFor(f).summary}</p><span className="tile-3d">
                  <p>{copyFor(f).summary}</p>  <Icon name="cube" size={13} /> {products.filter((p) => p.familySlug === f.slug && p.hasModel).length} in 3D
                  <p>{copyFor(f).summary}</p></span>
                </span>
                <span className="n">{f.count}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="stack">
          <div>
            <span className="eyebrow">Tools</span>
            <h2>Work the way you need to</h2>
          </div>
          <div className="tile-grid">
            {TOOLS.map((t) => (
              <Link key={t.to} to={t.to} className="tile" style={{ gridTemplateColumns: '48px minmax(0, 1fr)' }}>
                <span style={{ color: 'var(--accent)' }}>
                  <Icon name={t.icon} size={40} strokeWidth={1.2} />
                </span>
                <span>
                  <h3>{t.title}</h3>
                  <p>{t.text}</p>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="stack">
          <div>
            <span className="eyebrow">How it works</span>
            <h2>From a part number to an answer in three steps</h2>
          </div>
          <ol className="tile-grid">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card card-pad stack" style={{ gridTemplateColumns: 'unset', gap: 8 }}>
                <span className="eyebrow" style={{ color: 'var(--accent)' }}>
                  0{i + 1}
                </span>
                <h3>{s.title}</h3>
                <p className="muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="card card-pad stack" style={{ gap: 14 }}>
          <span className="eyebrow">Enquiry</span>
          <h2>No prices on the site. Every enquiry is a request for quotation.</h2>
          <p className="muted" style={{ maxWidth: '64ch' }}>
            Build a request list with quantities and materials, then send it to NRB by email or WhatsApp. The message is complete on arrival: part numbers, sizes, materials, quantities and your details.
          </p>
          <div className="btn-row">
            <Link to="/request/" className="btn btn-primary">
              <Icon name="mail" size={18} /> Open the request list
            </Link>
            <Link to="/configure/" className="btn">
              Configure first
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
