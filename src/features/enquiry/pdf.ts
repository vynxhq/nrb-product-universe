import type { ContactFields, RequestLine } from '../../lib/enquiry'

export interface PdfInput {
  brand: string
  draftNotice: string
  lines: RequestLine[]
  contact: ContactFields
  sourceUrl: string
  /** PNG data URL of the QR code, when one was drawn. */
  qr?: string | null
}

const PAGE = { w: 210, h: 297, margin: 18 }

/** Draws a fresh document and saves it. jsPDF is loaded only when someone asks for the file. */
export async function downloadRequestPdf(input: PdfInput): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const { w, margin } = PAGE
  const width = w - margin * 2
  let y = margin

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.text(input.brand.toUpperCase(), margin, y + 6)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.setTextColor(110)
  doc.text('Request for quotation', margin, y + 12.5)
  if (input.draftNotice) {
    doc.setFontSize(8.5)
    doc.setTextColor(170, 110, 0)
    doc.text(input.draftNotice, margin, y + 18)
  }
  doc.setDrawColor(225)
  doc.line(margin, y + 22, w - margin, y + 22)
  y += 30

  const cols = [8, 62, 118, 150]
  const head = ['No.', 'Part number and size', 'Material', 'Qty']
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(120)
  head.forEach((h, i) => doc.text(h, margin + cols[i]!, y))
  doc.setDrawColor(200)
  doc.line(margin, y + 1.8, w - margin, y + 1.8)
  y += 7.5
  doc.setTextColor(20)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  input.lines.forEach((line, i) => {
    if (y > PAGE.h - 70) {
      doc.addPage()
      y = margin
    }
    const title = `${line.custom ? 'Custom: ' : ''}${line.partNumber}`
    const parts = doc.splitTextToSize(`${title} — ${line.spec}`, 52) as string[]
    doc.text(String(i + 1), margin + cols[0]!, y)
    doc.text(parts, margin + cols[1]!, y)
    doc.text(line.material || 'any', margin + cols[2]!, y)
    doc.text(String(line.qty), margin + cols[3]!, y)
    y += 4.6 * parts.length + 2.6
  })
  y += 4

  const details: [string, string][] = [
    ['Name', input.contact.name],
    ['Company', input.contact.company],
    ['Country', input.contact.country],
    ['Message', input.contact.message],
    ['Source', input.sourceUrl],
  ]
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(120)
  doc.text('YOUR DETAILS', margin, y)
  y += 5.5
  doc.setTextColor(20)
  for (const [label, value] of details) {
    const parts = doc.splitTextToSize(`${label}: ${value || 'not given'}`, input.qr ? 118 : width) as string[]
    doc.text(parts, margin, y)
    y += 4.6 * parts.length
  }
  y += 4
  doc.setFontSize(8.5)
  doc.setTextColor(110)
  doc.text(doc.splitTextToSize('No prices are shown: every enquiry is a request for quotation. Dimensions are those published by NRB or derived for this catalogue and are confirmed by NRB with the quotation.', width) as string[], margin, y)
  if (input.qr) doc.addImage(input.qr, 'PNG', w - margin - 46, PAGE.h - margin - 46, 46, 46)

  doc.save('NRB-request.pdf')
}

/** Short readable inch text for anything a template wants to print. */
