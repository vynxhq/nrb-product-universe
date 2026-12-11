# NRB product universe

The product webapp for NRB Hydraulics: 280 configurations in 11 families, a catalogue with filters, a
configurator, a part-number decoder, 3D views, a one-page datasheet per product, and a request list
that is sent by email or WhatsApp. Fully static: every page is a file, so it runs on GitHub Pages.

The site is in **staging mode**: every page carries a draft notice and asks search engines to stay out.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173/nrb-product-universe/
```

## Build, preview, test

```bash
npm run build      # writes dist/ : 302 pages
npm run preview    # http://localhost:4173/nrb-product-universe/
npm run verify     # typecheck, lint, unit tests, then the end-to-end suite on phone, tablet and desktop
npm run lighthouse # mobile Lighthouse on the home, a family and a product page; needs the preview running
```

The end-to-end suite starts its own preview server. If one is already running on port 4173, add
`NRB_E2E_REUSE=1`. Lighthouse takes `NRB_LIGHTHOUSE_RUNS` (default 3), `NRB_LIGHTHOUSE_MIN` (default 95)
and `CHROME_PATH`.

## Where things live

| Path | What it is |
|---|---|
| `site.config.ts` | Every value that needs a decision before launch. Start here. |
| `webapp-data/` | The pipeline's output: `products.json` and the 3D models. The only source of product facts. |
| `public/models/` | The 3D models the site serves, copied from `webapp-data` by `prepare:data`. |
| `scripts/prepare-data.ts` | Turns `products.json` into what the site reads. Run by `build` and `dev`. |
| `scripts/build.mjs` | Builds the app and renders every page to its own HTML file. |
| `src/` | The app. Pages in `src/pages`, features in `src/features`, pure logic in `src/lib`. |
| `tests/`, `e2e/` | Unit tests (Vitest) and end-to-end tests (Playwright). |

## The 3D models

Every one of the 280 configurations has an interactive model, built from the dimensions held for it. The
models for Adaptor, Male Connector and Female Connector were generated from NRB's own F and L; the others are
representative shapes built from the rest of the parameters (NRB's catalogue where it has the value, else the
Parker reference, standard references and inference). A product page says **Approximate model** wherever its
dimensions are not from NRB's catalogue. The Excel workbook prepared for NRB lists the source and confidence of
every parameter.

The models are reached from everywhere, and every way ends on a live model:

- **The 3D page** (`/3d/`) is the main way: a large viewer that is on as soon as the page opens, the family's
  parts beside it as pictures to step through, and previous / next across all 280. `/3d/?p=<id>` opens one
  part, `/3d/?f=<family>` one family. It is in the top navigation, the phone tab bar and the footer.
- **Catalogue cards and table rows** carry a 3D control that opens the product page with the model on
  (`/products/<id>/?view=3d`).
- The **home page** shows a 3D showcase and a 3D count on every family tile; a **family page** shows its
  sample part as a picture with "View in 3D"; the **configurator** and the **decoder** link the part they
  land on into the 3D page.
- An ordinary product page still loads its model only on request ("View in 3D").

Each model's four-view render is cut into a small WebP picture (`*-thumb.webp`) when the data is prepared;
the lists show those, never live models.

Models are generated outside this repository (`gen_forma.py` and `gen_forma_more.py` in the project's work
folder) into `Forma Pilot`, then exported into `webapp-data` by `export_webapp_data.py`.

## Changing the site

**Site address, contact details, launch switches.** Edit `site.config.ts` and build again.
`basePath` is `/nrb-product-universe/` because GitHub Pages serves a project site under `/<repository>/`;
set it to `/` when the site moves to its own domain.

**Publishing.** The site goes live when `draftNotice` and `noIndex` in `site.config.ts` are both `false`.
Do this only once NRB has approved the content.

**New or corrected product data.** Never edit `webapp-data/products.json` or anything in `public/data`
by hand, and never write a product fact into the code. When the pipeline has produced new files:

```bash
npm run sync:data   # copies the pipeline's output into the repository
npm run build
npm run verify
```

**Deploying.** Push to `main`. Then, in the repository on GitHub: Settings → Pages → Source:
**GitHub Actions**. The workflow `Deploy to GitHub Pages` (`.github/workflows/pages.yml`) is started by
hand from the Actions tab. It is deliberately not started automatically, so nothing is published until
NRB has approved.

**Fonts.** The three typefaces are preloaded and use `font-display: optional`. On a normal connection
they are there for the first paint; on a slow one the system typefaces stand in for that visit. The page
is then laid out once.

## Analytics

Off. While `analytics.enabled` is `false` in `site.config.ts`, no counting script is loaded and
`track()` in `src/lib/track.ts` does nothing. To switch it on, set `enabled`, `scriptUrl` (a self-hosted,
cookie-free counter: Plausible or Umami) and `dataDomain`. Seven events are counted: added to request
list, enquiry by email, enquiry by WhatsApp, request sent by email, request sent by WhatsApp, request
PDF and datasheet PDF. An event carries the product family and nothing else about the visitor.

## Decisions needed before launch

1. **Enquiry email.** `zehra@nrbhydro.com` is the address printed on nrbhydro.com. NRB to confirm it
   should receive enquiries.
2. **WhatsApp number.** NRB's website lists no WhatsApp number. The default is the first phone number
   printed there (+91 9320 430 030). NRB to confirm, or set `whatsapp.enabled` to `false`.
3. **Part numbers flagged draft** in the data: NRB to confirm them. They are marked in review mode.
4. **Three pipe-nipple rows share a part number.** They are shown as the data holds them. NRB to say
   whether the numbers should differ.
5. **Parker cross-references.** Shown wherever the data holds one. NRB to confirm they may be public.
6. **Final address** of the site: GitHub Pages under this repository, or a domain.
7. **Approval to publish**, given by NRB after reviewing the staging site.

## The data pipeline

The data pipeline that produces `webapp-data/` from NRB's source files lives outside this repository.
This repository carries the pipeline's output, so it builds on its own; a fresh run of the pipeline
replaces it through `npm run sync:data`.
