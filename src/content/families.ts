/**
 * Family page copy. Generic engineering descriptions of what each kind of part does, with no claims about NRB.
 * Decision 10 in the open-decisions file: NRB reviews this copy during validation.
 * Sizes, pressures and materials shown on family pages are computed from the data, never written here.
 */
import type { Family } from '../lib/types'

export interface FamilyCopy {
  /** One line under the title. */
  summary: string
  /** How the part works and how to choose it. */
  how: string[]
  applications: string[]
  industries: string[]
  media: string
  /** What the configurator calls the choices for this family. */
  choice: 'ends' | 'size-thread' | 'size-length'
}

export const FAMILY_COPY: Record<string, FamilyCopy> = {
  'jic-nut': {
    summary: 'The wrenching half of a flare assembly: its thread draws the flared seat onto the insert.',
    how: [
      'The nut threads over the fitting body or hose end and pulls the 37° flared seat against the insert, so the two cones meet and seal metal to metal.',
      'Choose the series by thread: UNF nuts belong to the 6K series, BSPP nuts to the 20K series. Nut, insert and ferrule of one dash size and one series assemble together.',
      'The seal is made by the seats meeting, not by the thread torque. Follow the assembly specification of the hose fitting.',
    ],
    applications: ['Hose-to-tube assemblies', 'Hose end fittings', 'Tube-end assemblies'],
    industries: ['Fluid power', 'Machine tools', 'Hydraulic machinery'],
    media: 'Hydraulic oils and fluids compatible with the material of the fitting. Ask NRB before using water, chemicals or gas.',
    choice: 'size-thread',
  },
  'jic-insert': {
    summary: 'The sleeve between the nut and the flared seat: its cone is the other half of the seal.',
    how: [
      'The insert sits inside the nut. Its outer cone receives the flare of the tube end or hose fitting; its inner face seals against the body.',
      'Use the insert of the same dash size and series as the nut: UNF for the 6K series, BSPP for the 20K series.',
      'A nicked or scored cone will leak. Protect the seat and check it before assembly.',
    ],
    applications: ['Hose-to-tube assemblies', 'Hose end fittings', 'Tube-end assemblies'],
    industries: ['Fluid power', 'Machine tools', 'Hydraulic machinery'],
    media: 'Hydraulic oils and fluids compatible with the material of the fitting. Ask NRB before using water, chemicals or gas.',
    choice: 'size-thread',
  },
  'ferrule-collar': {
    summary: 'A collar that is crimped onto the hose to give the assembly its grip and keep the bore open.',
    how: [
      'The ferrule is crimped onto the hose together with the insert. Smooth-bore ferrules belong to the 6K series, grooved ferrules to the 20K series.',
      'Match the ferrule to the hose bore (the dash size) and to the series of the nut and insert.',
      'Crimp diameter is set by the hose and ferrule combination. Ask NRB for the crimp specification.',
    ],
    applications: ['Hose assemblies', 'Crimp fittings'],
    industries: ['Hose assembly shops', 'Fluid power', 'Hydraulic machinery'],
    media: 'Whatever the hose carries: the ferrule is outside the wetted path.',
    choice: 'size-thread',
  },
  'steel-tube-end': {
    summary: 'A flared tube end crimped onto a hose, so a hose can be joined to a flare fitting.',
    how: [
      'The tube end has a 37° flare on one side and is crimped onto the hose on the other, with a nut over it.',
      'It closes against an insert of the same dash size in the 6K series.',
      'Order it with the nut and insert of the same size, or ask NRB for a complete hose assembly.',
    ],
    applications: ['Hose-to-tube assemblies', 'Hose end fittings'],
    industries: ['Fluid power', 'Machine tools', 'Hydraulic machinery'],
    media: 'Hydraulic oils and fluids compatible with the material of the tube end. Ask NRB before using water, chemicals or gas.',
    choice: 'size-thread',
  },
  'male-insert': {
    summary: 'An insert with a male thread, crimped into a hose to connect it to a port.',
    how: [
      'The male insert seals on its thread: NPT seals on the taper, BSP on the thread or a bonded seal depending on the port design.',
      'Choose the thread (NPT or BSP) and the size of the port, then the dash size of the hose.',
      'State the port thread standard when ordering: parallel (BSPP) and taper (BSPT) threads look alike and do not interchange.',
    ],
    applications: ['Hose-to-port connections', 'Crimp fittings'],
    industries: ['Fluid power', 'Hydraulic machinery', 'Machine tools'],
    media: 'Hydraulic oils and fluids compatible with the material of the fitting. Ask NRB before using water, chemicals or gas.',
    choice: 'size-thread',
  },
  '90-degree-bend': {
    summary: 'A hose-end fitting that turns the run through 90° where a straight fitting will not fit.',
    how: [
      'The bend carries the same flared seat and nut as a straight fitting, so it assembles with the nut, insert and ferrule of its dash size.',
      'Allow for the drop and the centre-to-end distance when routing a hose: a tight bend close to the fitting shortens hose life.',
      'Both ends of the range use the UNF-threaded 6K series components.',
    ],
    applications: ['Hose routing in tight spaces', 'Manifold connections'],
    industries: ['Fluid power', 'Mobile machinery', 'Machine tools'],
    media: 'Hydraulic oils and fluids compatible with the material of the fitting. Ask NRB before using water, chemicals or gas.',
    choice: 'size-thread',
  },
  '45-degree-bend': {
    summary: 'A hose-end fitting that angles the run by 45° for a gentler change of direction.',
    how: [
      'The bend carries the same flared seat and nut as a straight fitting, so it assembles with the nut, insert and ferrule of its dash size.',
      'A 45° change puts less bend stress on the hose than a 90° elbow where the layout allows it.',
      'Both ends of the range use the UNF-threaded 6K series components.',
    ],
    applications: ['Hose routing in tight spaces', 'Manifold connections'],
    industries: ['Fluid power', 'Mobile machinery', 'Machine tools'],
    media: 'Hydraulic oils and fluids compatible with the material of the fitting. Ask NRB before using water, chemicals or gas.',
    choice: 'size-thread',
  },
  adaptor: {
    summary: 'A straight part that joins two end connections of different size, type or gender.',
    how: [
      'A female (MP or HP) end is a cone-and-thread connection closed by a nut of the same size; an NPT female end seals on its taper thread.',
      'A male end (MPM, HPM) threads into a female end of the same series and size; an NPT male end seals in a female NPT port.',
      'Work from the port: choose end 1 to match the fixed connection, then end 2 to match the hose fitting or the next part.',
    ],
    applications: ['Joining hose fittings to ports', 'Changing size or thread type', 'Repair and conversion'],
    industries: ['Fluid power', 'Machine tools', 'Hydraulic machinery', 'Hose assembly shops'],
    media: 'Hydraulic oils and fluids compatible with the material of the fitting. Ask NRB before using water, chemicals or gas.',
    choice: 'ends',
  },
  'male-connector': {
    summary: 'A connector with a male NPT thread on one end and a medium-pressure female cone on the other.',
    how: [
      'The NPT male end screws into a female NPT port and seals on the taper thread.',
      'The MP female end takes a nut and insert of the same size in the 20K series, closing on the hose fitting.',
      'The hex is sized in the catalogue, so check the clearance around the port before ordering.',
    ],
    applications: ['Hose-to-port connections', 'Connecting a hose to equipment'],
    industries: ['Fluid power', 'Machine tools', 'Hydraulic machinery'],
    media: 'Hydraulic oils and fluids compatible with the material of the fitting. Ask NRB before using water, chemicals or gas.',
    choice: 'ends',
  },
  'female-connector': {
    summary: 'A connector with a female NPT thread on one end and a medium-pressure female cone on the other.',
    how: [
      'The NPT female end screws onto a male NPT thread and seals on the taper thread.',
      'The MP female end takes a nut and insert of the same size in the 20K series, closing on the hose fitting.',
      'The hex is sized in the catalogue, so check the clearance around the port before ordering.',
    ],
    applications: ['Hose-to-port connections', 'Connecting a hose to equipment'],
    industries: ['Fluid power', 'Machine tools', 'Hydraulic machinery'],
    media: 'Hydraulic oils and fluids compatible with the material of the fitting. Ask NRB before using water, chemicals or gas.',
    choice: 'ends',
  },
  'pipe-nipple': {
    summary: 'A short threaded pipe with a left-hand thread, ordered by length.',
    how: [
      'The thread is left-hand: it tightens when turned anti-clockwise. Check the port before ordering.',
      'The catalogue gives the outside and inside diameter for each size and pressure rating; the length is not published.',
      'State the length you need in the enquiry and NRB will confirm it.',
    ],
    applications: ['Pipe runs', 'Manifold connections'],
    industries: ['Fluid power', 'Hydraulic machinery'],
    media: 'Hydraulic oils and fluids compatible with the material of the nipple. Ask NRB before using water, chemicals or gas.',
    choice: 'size-length',
  },
}

export function copyFor(family: Family): FamilyCopy {
  return FAMILY_COPY[family.slug] ?? { summary: family.description, how: [], applications: [], industries: [], media: '', choice: 'size-thread' }
}
