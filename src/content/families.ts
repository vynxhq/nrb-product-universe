/**
 * Family page copy. Generic engineering descriptions of what each kind of part does, with no claims about NRB.
 * Decision 10 in the open-decisions file: NRB reviews this copy during validation.
 * Sizes, pressures and materials shown on family pages are computed from the data, never written here.
 * Where a line names a series or a thread, it is one the catalogue holds for that family.
 */
import type { Family } from '../lib/types'

export interface FamilyCopy {
  /** One line under the title. */
  summary: string
  /** How the part works and how to choose it. */
  how: string[]
  applications: string[]
  media: string
  /** What the configurator calls the choices for this family. */
  choice: 'ends' | 'size-thread' | 'size-length'
}

const OIL = 'Hydraulic oil and fluids compatible with the material. Ask NRB before use with water, chemicals or gas.'

export const FAMILY_COPY: Record<string, FamilyCopy> = {
  'jic-nut': {
    summary: 'The nut that pulls a 37° flared seat onto the insert and closes the joint.',
    how: [
      'It threads over the fitting body or hose end and draws the flared seat against the insert, so the two 37° cones meet and seal metal to metal.',
      'The thread tells the series: UNF nuts are 6K, BSPP nuts are 20K. A nut assembles with the insert and ferrule of the same dash size and series.',
      'The seal is made by the seats meeting, not by how hard the nut is pulled up. Torque to the assembly specification of the hose fitting.',
    ],
    applications: ['Hose-to-tube assemblies', 'Hose end fittings', 'Tube-end assemblies'],
    media: OIL,
    choice: 'size-thread',
  },
  'jic-insert': {
    summary: 'The seated half of a flare joint: its cone takes the flare and its face closes against the body.',
    how: [
      'It sits inside the nut. Its outer cone receives the flare of the tube end or hose fitting; its inner face closes against the body.',
      'Use the insert of the same dash size and series as the nut: UNF for 6K, BSPP for 20K.',
      'A nicked or scored cone leaks. Keep the seat clean and look at it before assembly.',
    ],
    applications: ['Hose-to-tube assemblies', 'Hose end fittings', 'Tube-end assemblies'],
    media: OIL,
    choice: 'size-thread',
  },
  'ferrule-collar': {
    summary: 'The collar crimped over the hose so the assembly holds and the bore stays open.',
    how: [
      'The ferrule is crimped onto the hose together with the insert. Smooth-bore ferrules belong to the 6K series, grooved ferrules to 20K.',
      'Match the ferrule to the hose bore (the dash size) and to the series of the nut and insert.',
      'The crimp diameter is set by the hose and ferrule combination. Ask NRB for the crimp specification.',
    ],
    applications: ['Hose assemblies', 'Crimp fittings'],
    media: 'Whatever the hose carries: the ferrule is outside the wetted path.',
    choice: 'size-thread',
  },
  'steel-tube-end': {
    summary: 'A flared tube end crimped onto a hose, so the hose can be joined to a nut and insert.',
    how: [
      'One side carries a 37° flare, the other is crimped onto the hose; a nut runs on it.',
      'It closes against an insert of the same dash size in the 6K series.',
      'Order it with the nut and insert of the same size, or ask NRB for a complete hose assembly.',
    ],
    applications: ['Hose-to-tube assemblies', 'Hose end fittings'],
    media: OIL,
    choice: 'size-thread',
  },
  'male-insert': {
    summary: 'An insert with a male thread, crimped into a hose end to screw straight into a port.',
    how: [
      'NPT seals on its taper thread. The catalogue lists BSPP and BSPT together, so say which one the port needs when ordering.',
      'Choose the thread and size of the port, then the dash size of the hose.',
      'A parallel and a taper thread of the same size look alike and do not interchange.',
    ],
    applications: ['Hose-to-port connections', 'Crimp fittings'],
    media: OIL,
    choice: 'size-thread',
  },
  '90-degree-bend': {
    summary: 'A 90° elbow with a flared seat and a nut at each end, for where a straight fitting will not fit.',
    how: [
      'Each end carries a flared seat and a nut, and assembles with the insert and ferrule of its dash size.',
      'Allow for the centre-to-end distance when routing: a hose bent sharply right after the fitting fails early.',
      'Seven sizes from 1/4" to 1", all in the 6K series with UNF threads.',
    ],
    applications: ['Hose routing in tight spaces', 'Manifold connections'],
    media: OIL,
    choice: 'size-thread',
  },
  '45-degree-bend': {
    summary: 'A 45° elbow: the same joint as the 90° bend, for a gentler change of direction.',
    how: [
      'Each end carries a flared seat and a nut, and assembles with the insert and ferrule of its dash size.',
      'A 45° change bends the hose less than a 90° elbow, where the layout allows it.',
      'Seven sizes from 1/4" to 1", all in the 6K series with UNF threads.',
    ],
    applications: ['Hose routing in tight spaces', 'Manifold connections'],
    media: OIL,
    choice: 'size-thread',
  },
  adaptor: {
    summary: 'A straight hex part that joins two ends of different size, type or gender.',
    how: [
      'A female (MP or HP) end is a cone-and-thread connection closed by a nut of the same size; an NPT female end seals on its taper thread.',
      'A male end (MPM, HPM) threads into a female end of the same series and size; an NPT male end seals in a female NPT port.',
      'Work from the port: choose end 1 to match the fixed connection, then end 2 to match the hose fitting or the next part.',
    ],
    applications: ['Joining hose fittings to ports', 'Changing size or thread type', 'Repair and conversion'],
    media: OIL,
    choice: 'ends',
  },
  'male-connector': {
    summary: 'A connector with a female cone on one end and a male NPT thread on the other, taking a hose to a port.',
    how: [
      'The NPT male end screws into a female NPT port and seals on the taper thread.',
      'The female cone takes a nut and insert of the same size. It comes as MP or HP: use the one the hose fitting is made for.',
      'The hex across flats is in the catalogue. Check the clearance around the port before ordering.',
    ],
    applications: ['Hose-to-port connections', 'Connecting a hose to equipment'],
    media: OIL,
    choice: 'ends',
  },
  'female-connector': {
    summary: 'A connector with a female cone on one end and a female NPT thread on the other, taking a hose to a male-threaded stub.',
    how: [
      'The NPT female end screws onto a male NPT thread and seals on the taper thread.',
      'The female cone takes a nut and insert of the same size. It comes as MP or HP: use the one the hose fitting is made for.',
      'The hex across flats is in the catalogue. Check the clearance around the port before ordering.',
    ],
    applications: ['Hose-to-port connections', 'Connecting a hose to equipment'],
    media: OIL,
    choice: 'ends',
  },
  'pipe-nipple': {
    summary: 'A short pipe threaded at both ends with a left-hand thread, ordered by length.',
    how: [
      'The thread is left-hand: it tightens when turned anti-clockwise. Check the port before ordering.',
      'The catalogue gives the outside and inside diameter for each size; the length is not published.',
      'State the length you need in the enquiry and NRB will confirm it.',
    ],
    applications: ['Pipe runs', 'Manifold connections'],
    media: OIL,
    choice: 'size-length',
  },
}

export function copyFor(family: Family): FamilyCopy {
  return FAMILY_COPY[family.slug] ?? { summary: family.description, how: [], applications: [], media: '', choice: 'size-thread' }
}
