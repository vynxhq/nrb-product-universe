import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { Icon } from "../components/Icons";
import { ProductArt } from "../components/FamilyArt";
import { useAddLine } from "../features/enquiry/AddToRequest";
import { PartNumberText } from "../features/catalogue/ProductList";
import { Stage } from "../features/product/Stage";
import { useHydrated } from "../lib/hooks";
import { brandTitle, usePageMeta } from "../lib/meta";
import { byId, displaySize, familyBySlug, products } from "../lib/products";
import { useProduct } from "../lib/productData";
import { usePrefs } from "../lib/prefs";

/**
 * The 3D page: every configuration as a model to turn, with the whole range beside it to step through.
 * The address bar names the part (`p`) or the family (`f`), so any view of it can be linked to.
 */
export default function ModelsPage() {
  const [params, setParams] = useSearchParams();
  const { unit, review } = usePrefs();
  const { flash, add } = useAddLine();
  // the pre-rendered page shows the first part; a link to another one is followed once the page has hydrated
  const ready = useHydrated();
  const askedFor = byId(ready ? (params.get("p") ?? "") : "");
  const familySlug = familyBySlug.has(params.get("f") ?? "")
    ? params.get("f")!
    : null;
  const summary =
    askedFor ??
    products.find((p) => p.familySlug === familySlug) ??
    products[0]!;
  const { product } = useProduct(summary.id);
  const family = familyBySlug.get(summary.familySlug)!;

  const list = useMemo(
    () => products.filter((p) => p.familySlug === summary.familySlug),
    [summary.familySlug],
  );
  const position = products.findIndex((p) => p.id === summary.id);
  const earlier = products[(position - 1 + products.length) % products.length]!;
  const later = products[(position + 1) % products.length]!;

  const show = (id: string) =>
    setParams({ p: id }, { preventScrollReset: true });
  const showFamily = (slug: string) => {
    const first = products.find((p) => p.familySlug === slug)!;
    setParams({ p: first.id, f: slug }, { preventScrollReset: true });
  };

  usePageMeta({
    title: brandTitle("3D models"),
    description: `Every one of the ${products.length} configurations in NRB Hydraulics' range as an interactive 3D model: turn it, zoom, look inside it, pull it apart.`,
  });

  return (
    <main
      id="main"
      tabIndex={-1}
      className="wrap page stack-l fade-in models-page"
    >
      <nav
        className="crumbs"
        aria-label="Breadcrumb"
        style={{ marginBottom: 0 }}
      >
        <Link to="/">Home</Link>
        <Icon name="chevron" size={14} />
        <span aria-current="page">3D models</span>
      </nav>

      <header className="models-head">
        <div className="stack" style={{ gap: 8 }}>
          <span className="eyebrow">Interactive 3D</span>
          <h1>3D models</h1>
        </div>
        <p className="lede">
          All {products.length} configurations as models you can turn, zoom,
          look inside and pull apart.
        </p>
      </header>

      <div className="models-body">
        <div
          className="chip-row models-families"
          role="group"
          aria-label="Family"
        >
          {products
            .filter(
              (p, i, all) =>
                all.findIndex((q) => q.familySlug === p.familySlug) === i,
            )
            .map((p) => (
              <button
                key={p.familySlug}
                type="button"
                className="chip"
                aria-pressed={p.familySlug === summary.familySlug}
                onClick={() => showFamily(p.familySlug)}
              >
                <span>{p.family}</span>
                <span className="n">
                  {products.filter((q) => q.familySlug === p.familySlug).length}
                </span>
              </button>
            ))}
        </div>

        <div className="models-grid">
          <div className="stack models-viewer" style={{ gap: 12 }}>
            <div className="toolbar models-part">
              <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                <h2 className="mono models-pn">
                  <PartNumberText p={summary} review={review} />
                </h2>
                <span className="small muted">
                  {family.name} · {displaySize(summary)} · {position + 1} of{" "}
                  {products.length}
                </span>
              </div>
              <div className="grow" />
              <div
                className="seg"
                role="group"
                aria-label="Step through the models"
              >
                <button
                  type="button"
                  className="models-step"
                  onClick={() => show(earlier.id)}
                  aria-label={`Previous model: ${earlier.partNumber}`}
                >
                  <Icon name="chevron" size={16} style={{ rotate: "90deg" }} />{" "}
                  Previous
                </button>
                <button
                  type="button"
                  className="models-step"
                  onClick={() => show(later.id)}
                  aria-label={`Next model: ${later.partNumber}`}
                >
                  Next{" "}
                  <Icon name="chevron" size={16} style={{ rotate: "-90deg" }} />
                </button>
              </div>
            </div>

            <Stage summary={summary} product={product} unit={unit} startIn3D />

            <div className="btn-row models-actions">
              <Link className="btn btn-primary" to={`/products/${summary.id}/`}>
                Full details
              </Link>
              <button
                type="button"
                className="btn"
                onClick={() => add(summary)}
              >
                <Icon name="plus" size={18} /> Add to request
              </button>
              {flash && (
                <span className="flash" role="status">
                  <Icon name="check" size={16} /> {flash}
                </span>
              )}
            </div>
          </div>

          <aside className="models-picker card" aria-label="Choose a model">
            <div className="models-picker-head">
              <h2 className="small">{family.name}</h2>
              <span className="small muted">
                {list.length} {list.length === 1 ? "model" : "models"}
              </span>
            </div>
            <ul className="models-list">
              {list.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className="models-item"
                    aria-current={p.id === summary.id ? "true" : undefined}
                    onClick={() => show(p.id)}
                  >
                    <span className="models-thumb" data-nss>
                      {p.thumb ? (
                        <img
                          src={`${import.meta.env.BASE_URL}${p.thumb}`}
                          alt={`3D model of ${p.partNumber}`}
                          width={56}
                          height={56}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <ProductArt product={p} />
                      )}
                    </span>
                    <span className="stack" style={{ gap: 0, minWidth: 0 }}>
                      <PartNumberText p={p} review={review} />
                      <span className="small muted mono">{displaySize(p)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </main>
  );
}
