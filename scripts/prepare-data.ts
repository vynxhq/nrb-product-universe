/**
 * prepare-data: reads 03 Output Files/webapp-data and writes what the site needs.
 *
 *   src/data/generated/index.json   light catalogue index, bundled at build time
 *   public/data/products/<id>.json  one full record per product (geometry, sources, review)
 *   public/models/<family>/*.glb    3D models
 *   public/models/<family>/*-thumb.webp   a small picture of each model, for the lists
 *   public/data/families.json       family list with counts (review tools)
 *
 * The site never reads from the source folder at run time.
 * Run with:  npm run prepare:data     (Node 22.12+ or 24: TypeScript is stripped natively)
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
/**
 * Where the pipeline's output is read from. In order: NRB_DATA_DIR if set; the folder the pipeline writes to,
 * next to the project (03 Output Files/webapp-data); the copy kept inside the repository, which is what
 * a build on GitHub Actions uses. Run `npm run sync:data` after the pipeline has written new files.
 */
const sibling = path.resolve(projectRoot, '..', 'webapp-data')
const inRepo = path.join(projectRoot, 'webapp-data')
const sourceDir =
  process.env.NRB_DATA_DIR ?? (existsSync(path.join(sibling, 'products.json')) ? sibling : existsSync(path.join(inRepo, 'products.json')) ? inRepo : fail('no webapp-data folder found'))
const publicDir = path.join(projectRoot, 'public')
const generatedDir = path.join(projectRoot, 'src', 'data', 'generated')

const END_CODES = ['MP', 'HP', 'MPM', 'HPM', 'NPTM', 'NPTF']
const INCH = 0.0254

function fail(message: string): never {
  throw new Error(`prepare-data: ${message}`)
}

function must<T>(value: T | null | undefined, message: string): T {
  if (value === null || value === undefined) fail(message)
  return value
}

interface GeometryParameter {
  inches: number
  mm: number
  text: string
  method: string
  confidence: string
  basis: string
  checkFailed: boolean
}

interface SourceProduct {
  id: string
  family: string
  familySlug: string
  partNumber: string
  partNumberIsDraft: boolean
  size: string
  dashSize: number | null
  pressure: { label: string; psi: number; bar: number }
  threadOrType: string | null
  ends: null | {
    t1: { size: string; sizeIn: number; code: string }
    t2: { size: string; sizeIn: number; code: string }
  }
  materials: string[]
  dimensions: { F: string | null; L: string | null; OD: string | null; ID: string | null }
  geometry: Record<string, GeometryParameter>
  sources: {
    dimensionSource: string
    parkerReference: string | null
    parkerDimensions: string | null
    componentSource: string | null
    note: string | null
  }
  review: {
    queryForNrb: string | null
    lowConfidenceParameters: string[]
    specificationConfirmedByNrb: boolean
  }
  model: null | { glb: string; png: string; svg: string }
}

interface SourceFile {
  generatedFrom: string
  status: string
  families: { slug: string; name: string; description: string }[]
  products: SourceProduct[]
}

/** Reads a value written the way NRB writes inches ('1 3/4"', '7/64"', '0.083"') and returns decimal inches. */
export function parseInch(text: string): number {
  // whole + fraction ('1 3/4"'), fraction alone ('3/4"'), or a decimal ('0.083"')
  const m = /^\s*(?:(\d+)(?:\s+(\d+)\/(\d+))?|(\d+)\/(\d+)|(\d+\.\d+))\s*"\s*$/.exec(text)
  if (!m) return Number.NaN
  if (m[1] !== undefined) return Number(m[1]) + (m[2] !== undefined ? Number(m[2]) / Number(m[3]) : 0)
  if (m[4] !== undefined) return Number(m[4]) / Number(m[5])
  return Number(m[6])
}

// ---------- outline from the generated drawing (shape only: no dimension is taken from it) ----------

interface Line { x1: number; y1: number; x2: number; y2: number }

function frontViewLines(svg: string): Line[] {
  const groups = [...svg.matchAll(/<g stroke="#0f172a"[^>]*>([\s\S]*?)<\/g>/g)]
  const front = must(groups[0], 'no part outline found in the drawing')
  const lines: Line[] = []
  for (const m of front[1]!.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/g)) {
    lines.push({ x1: +m[1]!, y1: +m[2]!, x2: +m[3]!, y2: +m[4]! })
  }
  return lines
}

/** Symmetric half-height of the silhouette at many stations along the axis. */
function envelope(lines: Line[], minX: number, maxX: number, cy: number): { x: number; h: number }[] {
  const step = 0.5
  const out: { x: number; h: number }[] = []
  for (let x = minX + step / 2; x < maxX; x += step) {
    let top = Number.POSITIVE_INFINITY
    let bottom = Number.NEGATIVE_INFINITY
    for (const l of lines) {
      const lo = Math.min(l.x1, l.x2)
      const hi = Math.max(l.x1, l.x2)
      if (l.x1 === l.x2) {
        if (Math.abs(x - l.x1) < 0.26) {
          top = Math.min(top, l.y1, l.y2)
          bottom = Math.max(bottom, l.y1, l.y2)
        }
      } else if (x >= lo && x <= hi) {
        const t = (x - l.x1) / (l.x2 - l.x1)
        const y = l.y1 + t * (l.y2 - l.y1)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
    if (Number.isFinite(top) && Number.isFinite(bottom)) out.push({ x, h: ((cy - top) + (bottom - cy)) / 2 })
  }
  return out
}

function simplify(points: { x: number; h: number }[], epsilon: number): { x: number; h: number }[] {
  if (points.length < 3) return points
  const first = must(points[0], 'empty profile')
  const last = must(points[points.length - 1], 'empty profile')
  let index = 0
  let distance = 0
  for (let i = 1; i < points.length - 1; i++) {
    const p = must(points[i], 'empty profile')
    const dx = last.x - first.x
    const dh = last.h - first.h
    const d = Math.abs(dh * p.x - dx * p.h + last.x * first.h - last.h * first.x) / Math.hypot(dx, dh)
    if (d > distance) {
      distance = d
      index = i
    }
  }
  if (distance > epsilon) {
    return [...simplify(points.slice(0, index + 1), epsilon).slice(0, -1), ...simplify(points.slice(index), epsilon)]
  }
  return [first, mid(points, first), last]
}

/** Keeps one interior point where the profile changes direction sharply (thread starts, shoulders). */
function mid(points: { x: number; h: number }[], a: { x: number; h: number }): { x: number; h: number } {
  let best = points[Math.floor(points.length / 2)] ?? a
  let jump = 0
  for (let i = 1; i < points.length - 1; i++) {
    const p = must(points[i], 'empty profile')
    const next = must(points[i + 1], 'empty profile')
    const d = Math.abs(next.h - p.h)
    if (d > jump) {
      jump = d
      best = p
    }
  }
  return best
}

// ---------- end faces from the GLB (bore and outside diameter, shape only) ----------

function glbPositions(file: string): Float32Array {
  const buf = readFileSync(file)
  if (buf.readUInt32LE(0) !== 0x46546c67) fail(`not a GLB file: ${file}`)
  let offset = 12
  let json: Record<string, unknown> | null = null
  let bin: Buffer | null = null
  while (offset < buf.length) {
    const length = buf.readUInt32LE(offset)
    const type = buf.readUInt32LE(offset + 4)
    const data = buf.subarray(offset + 8, offset + 8 + length)
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8')) as Record<string, unknown>
    if (type === 0x004e4942) bin = Buffer.from(data)
    offset += 8 + length
  }
  const j = must(json, `no JSON chunk in ${file}`)
  const binChunk = must(bin, `no BIN chunk in ${file}`)
  const meshes = must(j.meshes as { primitives: { attributes: Record<string, number> }[] }[], `no mesh in ${file}`)
  const attributes = must(meshes[0], 'no mesh').primitives[0]?.attributes
  const accessorIndex = must(attributes?.POSITION, `no POSITION in ${file}`)
  const accessors = j.accessors as { bufferView: number; byteOffset?: number; count: number }[]
  const views = j.bufferViews as { byteOffset?: number }[]
  const accessor = must(accessors[accessorIndex], `no accessor in ${file}`)
  const view = must(views[accessor.bufferView], `no bufferView in ${file}`)
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
  return new Float32Array(binChunk.buffer.slice(binChunk.byteOffset + start, binChunk.byteOffset + start + accessor.count * 12))
}

/** Distinct radii of the vertices lying on one end face, in inches. */
function faceRadii(positions: Float32Array, at: 'min' | 'max'): number[] {
  let xs = Number.POSITIVE_INFINITY
  let xe = Number.NEGATIVE_INFINITY
  for (let i = 0; i < positions.length; i += 3) {
    xs = Math.min(xs, positions[i]!)
    xe = Math.max(xe, positions[i]!)
  }
  const plane = at === 'min' ? xs : xe
  const radii: number[] = []
  for (let i = 0; i < positions.length; i += 3) {
    if (Math.abs(positions[i]! - plane) < 1e-6) radii.push(Math.hypot(positions[i + 1]!, positions[i + 2]!) / INCH)
  }
  radii.sort((a, b) => a - b)
  const distinct: number[] = []
  for (const r of radii) if (!distinct.length || r - distinct[distinct.length - 1]! > 0.002) distinct.push(r)
  // radii as diameters, smallest first: bore, thread or seal circle, outside
  return distinct.map((r) => Math.round(r * 20000) / 10000)
}

/** The length of the model along its axis: NRB's catalogue value, else the product's own length parameter. */
function modelLength(p: SourceProduct): number {
  const value = shownDims(p)[1]
  if (value) {
    const inches = parseInch(value)
    if (inches !== null) return inches
  }
  for (const name of ['Overall length', 'Overall length A', 'Length', 'Overall length A']) {
    const g = p.geometry[name]
    if (g && g.inches > 0) return g.inches
  }
  return must(undefined, `no overall length for ${p.id}`) as never
}

/** The silhouette taken straight from the model's vertices: the widest point along its length, station by station. */
function profileFromGlb(positions: Float32Array, lengthIn: number): { profile: [number, number][]; acrossCorners: number } {
  const bins = 96
  const width = new Float32Array(bins)
  for (let i = 0; i < positions.length; i += 3) {
    const b = Math.min(bins - 1, Math.max(0, Math.floor(((positions[i]! / INCH + lengthIn / 2) / lengthIn) * bins)))
    width[b] = Math.max(width[b]!, Math.hypot(positions[i + 1]!, positions[i + 2]!) / INCH)
  }
  // stations with no vertex take the width of their neighbour, so the outline has no gaps
  for (let i = 1; i < bins; i++) if (!width[i]) width[i] = width[i - 1]!
  for (let i = bins - 2; i >= 0; i--) if (!width[i]) width[i] = width[i + 1]!
  const profile = Array.from(width, (h, i) => [Math.round(((i + 0.5) / bins) * lengthIn * 10000) / 10000, Math.round(h * 10000) / 10000] as [number, number])
  return { profile, acrossCorners: Math.round(Math.max(...width) * 200000) / 10000 }
}

function outlineFor(product: SourceProduct): unknown {
  if (!product.model) return null
  // a bend has no single axis, so there is no side view to dimension: the page shows its family drawing
  if (product.familySlug.endsWith('degree-bend')) return null
  const svg = readFileSync(path.join(sourceDir, product.model.svg), 'utf8')
  const lines = frontViewLines(svg)
  if (lines.length < 10) fail(`drawing of ${product.id} has no usable outline`)
  const xs = lines.flatMap((l) => [l.x1, l.x2])
  const ys = lines.flatMap((l) => [l.y1, l.y2])
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2
  const lengthIn = modelLength(product)
  let glb: Float32Array
  try {
    glb = glbPositions(path.join(sourceDir, product.model.glb))
  } catch (error) {
    fail(String(error))
  }
  const scale = (maxX - minX) / lengthIn // drawing pixels per inch
  const full = envelope(lines, minX, maxX, cy)
  if (full.length < 10) {
    // the side-view drawing gives no silhouette for this part (a plain pipe, a bent tube): take it from the model
    return { length: lengthIn, ...profileFromGlb(glb, lengthIn), leftFace: faceRadii(glb, 'min'), rightFace: faceRadii(glb, 'max') }
  }
  const profile = simplify(full, 0.45).map((p) => [
    Math.round(((p.x - minX) / scale) * 10000) / 10000,
    Math.round((p.h / scale) * 10000) / 10000,
  ])
  let leftFace: number[] = []
  let rightFace: number[] = []
  try {
    leftFace = faceRadii(glb, 'min')
    rightFace = faceRadii(glb, 'max')
  } catch (error) {
    fail(String(error))
  }
  return { length: lengthIn, acrossCorners: Math.round((Math.max(...full.map((p) => p.h)) * 2 * 10000) / scale) / 10000, profile, leftFace, rightFace }
}

// ---------- main ----------

const raw = JSON.parse(readFileSync(path.join(sourceDir, 'products.json'), 'utf8')) as SourceFile
if (!Array.isArray(raw.products) || raw.products.length === 0) fail('products.json holds no products')
if (raw.families.length === 0) fail('products.json holds no families')

const familySlugs = new Set(raw.families.map((f) => f.slug))
const ids = new Set<string>()
const modelledSlugs = new Set<string>()
for (const slug of readdirSync(path.join(sourceDir, 'models'), { withFileTypes: true })) if (slug.isDirectory()) modelledSlugs.add(slug.name)

rmSync(path.join(publicDir, 'data', 'products'), { recursive: true, force: true })
for (const slug of modelledSlugs) rmSync(path.join(publicDir, 'models', slug), { recursive: true, force: true })
mkdirSync(path.join(publicDir, 'data', 'products'), { recursive: true })
mkdirSync(generatedDir, { recursive: true })

/**
 * The dimensions a page shows for a product. NRB's catalogue value where it has one; otherwise the value
 * from the inference layer (Parker reference, standard, derived or assumed), written as the data file writes it.
 * The Excel workbook that accompanies the site holds the source and confidence of every value.
 */
function shownDims(p: SourceProduct): (string | null)[] {
  const keys: [keyof SourceProduct['dimensions'], string[]][] = [
    ['F', ['Hex across flats', 'Hex / outside across flats', 'Body hex', 'Nut hex']],
    ['L', ['Overall length', 'Overall length A', 'Length']],
    ['OD', ['OD', 'Tube OD', 'Nose OD (thread minor dia)']],
    ['ID', ['ID', 'Bore', 'Bore (thread minor dia)', 'Hose bore', 'Tube bore']],
  ]
  return keys.map(([letter, candidates]) => {
    if (p.dimensions[letter]) return p.dimensions[letter]
    for (const name of candidates) {
      const g = p.geometry[name]
      if (g && g.inches > 0 && !Number.isNaN(parseInch(g.text))) return g.text
    }
    return null
  })
}

const index: unknown[][] = []
const warnings: string[] = []

for (const p of raw.products) {
  if (!/^[a-z0-9-]+$/.test(p.id)) fail(`id is not URL-safe: ${p.id}`)
  if (ids.has(p.id)) fail(`duplicate id: ${p.id}`)
  ids.add(p.id)
  if (!familySlugs.has(p.familySlug)) fail(`${p.id}: unknown family ${p.familySlug}`)
  if (p.materials.length === 0) fail(`${p.id}: no materials`)
  if (!(p.pressure.psi > 0) || !(p.pressure.bar > 0)) fail(`${p.id}: missing pressure rating`)
  if (p.ends) {
    for (const end of [p.ends.t1, p.ends.t2]) {
      if (!END_CODES.includes(end.code)) fail(`${p.id}: unknown end code ${end.code}`)
      if (!(end.sizeIn > 0)) fail(`${p.id}: end size missing`)
    }
  }
  const isNrb = p.sources.dimensionSource === 'NRB catalogue'
  if (isNrb !== p.review.specificationConfirmedByNrb) fail(`${p.id}: confirmed flag disagrees with the dimension source`)
  for (const key of ['F', 'L', 'OD', 'ID'] as const) {
    const value = p.dimensions[key]
    if (value !== null && Number.isNaN(parseInch(value))) fail(`${p.id}: cannot read dimension ${key} = ${value}`)
  }

  let outline: ReturnType<typeof outlineFor> = null
  let thumb: string | null = null
  if (p.model) {
    for (const kind of ['glb', 'png', 'svg'] as const) {
      const file = must(p.model[kind], `${p.id}: model without ${kind}`)
      if (!existsSync(path.join(sourceDir, file))) fail(`${p.id}: declared model file is missing: ${file}`)
    }
    outline = outlineFor(p)
    const target = path.join(publicDir, 'models', p.familySlug)
    mkdirSync(target, { recursive: true })
    const glbName = path.basename(must(p.model.glb, 'glb'))
    copyFileSync(path.join(sourceDir, must(p.model.glb, 'glb')), path.join(target, glbName))
    // the generated four-view drawing is opened from the review notes
    copyFileSync(path.join(sourceDir, must(p.model.svg, 'svg')), path.join(target, path.basename(p.model.svg)))
    // a small picture of the model for the lists: the isometric quarter of its four-view render
    const thumbName = `${glbName.replace(/.glb$/, '')}-thumb.webp`
    await sharp(path.join(sourceDir, must(p.model.png, 'png')))
      // the render writes a small view label in the corner of each quarter: the crop starts below it
      .extract({ left: 536, top: 532, width: 488, height: 488 })
      .resize(512, 512)
      .webp({ quality: 80 })
      .toFile(path.join(target, thumbName))
    thumb = `models/${p.familySlug}/${thumbName}`

    // The public drawing places the catalogue callouts on this outline, so the two must agree.
    // only a part with both catalogue callouts can be checked against them (a pipe nipple is published by OD and ID)
    if (isNrb && outline && p.dimensions.L && p.dimensions.F && (outline as { profile?: unknown }).profile) {
      const o = outline as { length: number; acrossCorners: number }
      const lIn = parseInch(must(p.dimensions.L, `${p.id}: no L`))
      const fIn = parseInch(must(p.dimensions.F, `${p.id}: no F`))
      if (Math.abs(o.length - lIn) > 0.002) warnings.push(`${p.id}: outline length ${o.length} differs from catalogue L ${lIn}`)
      if (Math.abs(o.acrossCorners * 0.8660254 - fIn) / fIn > 0.03) warnings.push(`${p.id}: outline hex ${o.acrossCorners} differs from catalogue F ${fIn}`)
    }
  }

  writeFileSync(
    path.join(publicDir, 'data', 'products', `${p.id}.json`),
    JSON.stringify({ ...p, glb: p.model ? `models/${p.familySlug}/${path.basename(p.model.glb)}` : null, sourceDrawing: p.model?.svg ?? null, outline }),
  )

  const end = (e: { size: string; sizeIn: number; code: string } | undefined) => (e ? [e.size, e.sizeIn, e.code] : null)
  index.push([
    p.id,
    p.partNumber,
    p.familySlug,
    p.size,
    p.dashSize,
    p.pressure.psi,
    p.pressure.bar,
    p.threadOrType,
    end(p.ends?.t1),
    end(p.ends?.t2),
    p.materials,
    isNrb ? 'nrb' : 'ref',
    p.model ? 1 : 0,
    p.partNumberIsDraft ? 1 : 0,
    ...shownDims(p),
    p.sources.dimensionSource,
    thumb,
    // silhouette stations [x, half-height, x, half-height, ...] in inches, for the small drawings in lists
    ...((outline as { profile: [number, number][] } | null)?.profile.flat() ?? []),
  ])
}

const generated = {
  generatedFrom: raw.generatedFrom,
  dataStatus: raw.status,
  families: raw.families,
  products: index,
}
writeFileSync(path.join(generatedDir, 'index.json'), JSON.stringify(generated))
// The same index is published as a file so the review tools and tests can read it without the bundle.
writeFileSync(path.join(publicDir, 'data', 'index.json'), JSON.stringify(generated))

// Self-hosted fonts: copied from the installed font packages so the stylesheet needs no third-party request.
const fontsDir = path.join(projectRoot, 'src', 'assets', 'fonts')
mkdirSync(fontsDir, { recursive: true })
const fonts: [string, string][] = [
  ['@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', 'inter-latin-wght-normal.woff2'],
  ['@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2', 'jetbrains-mono-latin-400-normal.woff2'],
  ['@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2', 'jetbrains-mono-latin-500-normal.woff2'],

]
for (const [from, to] of fonts) copyFileSync(path.join(projectRoot, 'node_modules', from), path.join(fontsDir, to))

console.log(`prepare-data: read ${sourceDir}`)
console.log(`prepare-data: ${raw.products.length} products, ${raw.families.length} families, ${index.filter((e) => e[12] === 1).length} outlines written.`)
for (const w of warnings) console.warn(`  known data issue, flagged in review mode: ${w}`)
