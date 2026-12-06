import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import config from '../../../site.config'
import type { Product, Unit } from '../../lib/types'
import { formatCatalogueLength, formatPressure } from '../../lib/units'
import { PartDrawing } from './PartDrawing'

const PAGE = { w: 210, h: 297, margin: 18 }
const DIM_NAME: Record<'F' | 'L' | 'OD' | 'ID', string> = { F: 'Hex across flats', L: 'Overall length', OD: 'Outside diameter', ID: 'Inside diameter' }

export interface DatasheetInput {
  product: Product
  unit: Unit
  /** Public address of the product page. */
  url: string
}

/**
 * The drawing's colours for paper, whatever the theme on screen: dark lines on white. The drawing names its
 * colours with style variables and currentColor, which a picture made from its markup cannot resolve.
 */
const PRINT_COLOURS: Record<string, string> = { '--fg': '#151515', '--faint': '#e6e6e2', '--line': '#c4c4bf', '--edge': '#4a4a4a', '--accent-text': '#151515', '--mono': 'Consolas, Menlo, monospace' }
const INK = '#151515'

interface Drawing {
  png: string
  /** Shape of the picture. */
  width: number
  height: number
  /** A family drawing that shows the form of the part and not its size. */
  schematic: boolean
}

/**
 * The product's drawing as a PNG, drawn off-screen with the same component the page shows.
 * Its colours are resolved to plain values, because a picture made from the SVG has no style sheet.
 */
async function drawingPng(product: Product, unit: Unit): Promise<Drawing | null> {
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = 'position:fixed;left:-20000px;top:0;width:720px;pointer-events:none'
  document.body.appendChild(host)
  const root = createRoot(host)
  try {
    flushSync(() => root.render(createElement(PartDrawing, { product, unit, detailed: true })))
    const svg = host.querySelector('svg')
    if (!svg) return null
    svg.setAttribute('color', INK)
    return { ...(await rasterise(svg)), schematic: !product.outline }
  } finally {
    root.unmount()
    host.remove()
  }
}

/** A PNG of the drawing at print resolution. */
async function rasterise(svg: SVGSVGElement): Promise<Pick<Drawing, 'png' | 'width' | 'height'>> {
  const box = svg.viewBox.baseVal
  const scale = Math.min(4, Math.max(2, 2200 / box.width))
  svg.removeAttribute('style')
  svg.setAttribute('width', String(Math.round(box.width * scale)))
  svg.setAttribute('height', String(Math.round(box.height * scale)))
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')

  const image = new Image()
  const loaded = new Promise<void>((done, fail) => {
    image.onload = () => done()
    image.onerror = () => fail(new Error('drawing not drawn'))
  })
  const markup = svg.outerHTML.replace(/var\(--([a-z0-9-]+)\)/g, (_, name: string) => PRINT_COLOURS[`--${name}`] ?? INK)
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  await loaded
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d')!.drawImage(image, 0, 0)
  return { png: canvas.toDataURL('image/png'), width: box.width, height: box.height }
}

/** The rows of the specification: a label and its value, as the product page prints them. */
function specification(product: Product, unit: Unit): [string, string][] {
  const both = (text: string | null) => `${formatCatalogueLength(text, unit)}  (${formatCatalogueLength(text, unit === 'in' ? 'mm' : 'in')})`
  const pressure = formatPressure(product.pressure, unit)
  const rows: [string, string][] = [['Part number', product.partNumber], ['Family', product.family]]
  rows.push(['Size', product.ends ? `${product.ends.t1.size}" × ${product.ends.t2.size}"` : product.size])
  if (product.ends) rows.push(['End 1', `${product.ends.t1.size}" ${product.ends.t1.code}`], ['End 2', `${product.ends.t2.size}" ${product.ends.t2.code}`])
  if (product.threadOrType) rows.push(['Thread / type', product.threadOrType])
  rows.push(['Working pressure', `${pressure.primary}  (${pressure.secondary})`], ['Materials', product.materials.join(', ')])
  for (const key of ['F', 'L', 'OD', 'ID'] as const) if (product.dimensions[key]) rows.push([`${key} · ${DIM_NAME[key]}`, both(product.dimensions[key])])
  rows.push(['Dimensions from', product.sources.dimensionSource])
  if (product.sources.parkerReference) rows.push(['Parker reference', product.sources.parkerReference])
  return rows
}

/**
 * One A4 page for one product: the dimensioned drawing, the specification as the page shows it, and the
 * address of the page as text and as a QR code. jsPDF and the QR code are loaded only when someone asks for the file.
 */
export async function downloadDatasheetPdf({ product, unit, url }: DatasheetInput): Promise<void> {
  const [{ jsPDF }, qr, drawing] = await Promise.all([
    import('jspdf'),
    import('qrcode').then((m) => m.toDataURL(url, { margin: 1, width: 512, errorCorrectionLevel: 'M', color: { dark: '#151515', light: '#ffffff' } })),
    drawingPng(product, unit),
  ])
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const { w, h, margin } = PAGE
  const width = w - margin * 2
  const half = width / 2
  let y = margin

  const heading = (text: string) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(120)
    doc.text(text, margin, y)
    y += 3
    doc.setDrawColor(200)
    doc.line(margin, y, w - margin, y)
    y += 6
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.setTextColor(20)
  doc.text(config.brand.toUpperCase(), margin, y + 6)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.setTextColor(110)
  doc.text('Product datasheet', margin, y + 12.5)
  if (config.draftNotice) {
    doc.setFontSize(8.5)
    doc.setTextColor(170, 110, 0)
    doc.text('Draft for NRB review. Not for publication.', margin, y + 18)
  }
  doc.setDrawColor(225)
  doc.line(margin, y + 22, w - margin, y + 22)
  y += 31

  const pressure = formatPressure(product.pressure, unit)
  doc.setTextColor(20)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text(product.partNumber, margin, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10.5)
  doc.setTextColor(90)
  const thread = product.threadOrType ? ` · ${product.threadOrType}` : ''
  doc.text(product.ends ? `${product.ends.t1.size}" ${product.ends.t1.code} × ${product.ends.t2.size}" ${product.ends.t2.code}${thread}` : `${product.size}${thread}`, margin, y + 6.5)
  doc.setFontSize(10)
  doc.text(`${pressure.primary}  ·  ${product.family}`, margin, y + 12)
  y += 19

  if (drawing) {
    // the dimensioned drawing fills the width; a schematic is kept small, so its lines stay at a print weight
    // the phone layout of the drawing is nearly square, so its height is capped to leave room for the table
    const drawW = drawing.schematic ? 110 : Math.min(width, (74 * drawing.width) / drawing.height)
    const drawH = (drawW * drawing.height) / drawing.width
    doc.addImage(drawing.png, 'PNG', margin + (width - drawW) / 2, y, drawW, drawH)
    y += drawH + 6
    if (drawing.schematic) {
      doc.setFontSize(8.5)
      doc.setTextColor(110)
      doc.text('Schematic: it shows the form of the part, not its size. The dimensions are in the specification below.', margin, y)
      y += 6
    }
  }
  y += 6

  heading('SPECIFICATION')
  const rows = specification(product, unit)
  for (let i = 0; i < rows.length; i += 2) {
    let rowHeight = 0
    rows.slice(i, i + 2).forEach(([label, value], column) => {
      const x = margin + column * half
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      doc.setTextColor(120)
      doc.text(label, x, y)
      doc.setTextColor(20)
      const parts = doc.splitTextToSize(value, half - 34) as string[]
      doc.text(parts, x + 30, y)
      rowHeight = Math.max(rowHeight, 4.6 * parts.length)
    })
    y += rowHeight + 2.8
  }
  y += 8

  heading('ENQUIRY')
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(20)
  // the QR code stands at the foot of the page, so the text keeps clear of it
  const clear = width - 52
  doc.text(doc.splitTextToSize(`No price is shown: every enquiry is a request for quotation. Write to ${config.enquiry.email} with the part number, or open the product page and choose Email or WhatsApp.`, clear) as string[], margin, y)
  y += 20
  doc.setFontSize(9)
  doc.setTextColor(110)
  doc.text(doc.splitTextToSize(url, clear) as string[], margin, y)
  doc.addImage(qr, 'PNG', w - margin - 46, h - margin - 46, 46, 46)
  if (y < h - margin - 20) doc.text(doc.splitTextToSize('Dimensions are those published by NRB or derived for this catalogue, and are confirmed by NRB with the quotation.', clear) as string[], margin, h - margin - 8)

  doc.save(`NRB-${product.partNumber.replace(/\s+/g, '-')}-datasheet.pdf`)
}
