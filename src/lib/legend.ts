/**
 * NRB's coding system (ICCL). This is a legend of what the codes mean, not product data:
 * every size, pressure and part number on the site still comes from the data file.
 */
import type { EndCode } from './types'

export interface CodeInfo {
  code: string
  short: string
  long: string
}

/** Item codes: the first token of a part number says what the part is. Longest first, so "MALE INSERT" wins over "INSERT". */
export const ITEM_CODES: { code: string; name: string; familySlug: string; what: string }[] = [
  { code: 'MALE INSERT', name: 'Male insert', familySlug: 'male-insert', what: 'insert with a male thread, crimped into a hose' },
  { code: 'P.NIPP', name: 'Pipe nipple', familySlug: 'pipe-nipple', what: 'short threaded pipe, cut to the length you specify' },
  { code: 'FERRULE', name: 'Ferrule', familySlug: 'ferrule-collar', what: 'collar crimped onto the hose' },
  { code: 'INSERT', name: 'Insert', familySlug: 'jic-insert', what: 'sleeve between the nut and the flared seat' },
  { code: 'ADPT', name: 'Adaptor', familySlug: 'adaptor', what: 'straight part joining two end connections' },
  { code: 'BEND', name: 'Bend', familySlug: '90-degree-bend', what: 'angled hose-end fitting' },
  { code: 'NUT', name: 'Nut', familySlug: 'jic-nut', what: 'flare nut that closes the assembly' },
  { code: 'STE', name: 'Steel tube end', familySlug: 'steel-tube-end', what: 'flared tube end crimped onto a hose' },
  { code: 'MC', name: 'Male connector', familySlug: 'male-connector', what: 'connector with a male NPT thread' },
  { code: 'FC', name: 'Female connector', familySlug: 'female-connector', what: 'connector with a female NPT thread' },
]

/** Size codes: the number before a connection code is the size in sixteenths of an inch. 2 is 1/8", 16 is 1". */
export const SIZE_CODES: Record<number, string> = {
  2: '1/8"',
  4: '1/4"',
  5: '5/16"',
  6: '3/8"',
  8: '1/2"',
  9: '9/16"',
  10: '5/8"',
  12: '3/4"',
  16: '1"',
  20: '1 1/4"',
  24: '1 1/2"',
  32: '2"',
}

export const CONNECTION_CODES: Record<string, CodeInfo> = {
  MP: { code: 'MP', short: 'medium-pressure female', long: 'medium-pressure female end (cone-and-thread)' },
  HP: { code: 'HP', short: 'high-pressure female', long: 'high-pressure female end (cone-and-thread)' },
  MPM: { code: 'MPM', short: 'medium-pressure male', long: 'medium-pressure male end (cone-and-thread)' },
  HPM: { code: 'HPM', short: 'high-pressure male', long: 'high-pressure male end (cone-and-thread)' },
  NM: { code: 'NPTM', short: 'NPT male', long: 'male NPT taper thread' },
  NPTM: { code: 'NPTM', short: 'NPT male', long: 'male NPT taper thread' },
  NF: { code: 'NPTF', short: 'NPT female', long: 'female NPT taper thread' },
  NPTF: { code: 'NPTF', short: 'NPT female', long: 'female NPT taper thread' },
}

export const SERIES_CODES: Record<string, { short: string; long: string }> = {
  UNF: { short: 'UNF thread', long: 'fine-pitch UNF thread (6K series)' },
  BSPP: { short: 'BSPP thread', long: 'parallel BSPP thread (20K series)' },
  'BSPP/BSPT': { short: 'BSPP or BSPT', long: 'parallel or tapered BSP thread' },
  BSP: { short: 'BSP thread', long: 'BSP thread' },
  NPT: { short: 'NPT thread', long: 'NPT taper thread' },
  LH: { short: 'left-hand', long: 'left-hand thread' },
  SB: { short: 'smooth bore', long: 'smooth bore' },
  GR: { short: 'grooved', long: 'grooved outside' },
}

export const END_ORDER: EndCode[] = ['MP', 'HP', 'MPM', 'HPM', 'NPTM', 'NPTF']

/** Filter and chart labels for the thread series that occur in the data. */
export const THREAD_DESCRIPTIONS: Record<string, string> = {
  UNF: 'UNF · fine thread, 6K series',
  BSPP: 'BSPP · parallel pipe thread, 20K series',
  'BSPP/BSPT': 'BSPP or BSPT · parallel or taper, not decided',
  NPT: 'NPT · taper pipe thread',
  LH: 'LH · left-hand',
  'Smooth bore': 'Smooth bore',
  Grooved: 'Grooved',
}

export function endDescription(code: string, size: string): string {
  const info = CONNECTION_CODES[code]
  return info ? `${size}" ${info.short}` : `${size}" ${code}`
}

/** Glossary entries for the reference page. */
export const GLOSSARY: { term: string; meaning: string }[] = [
  ...Object.values(CONNECTION_CODES)
    .filter((c, i, all) => all.findIndex((x) => x.code === c.code) === i)
    .map((c) => ({ term: c.code, meaning: c.long })),
  { term: 'K', meaning: 'thousand psi of working pressure: 6K is up to 6,000 psi, 20K is up to 20,000 psi' },
  { term: 'Dash size', meaning: 'tube size in sixteenths of an inch: -04 is 1/4", -08 is 1/2", -16 is 1"' },
  { term: 'Hex across flats (F)', meaning: 'distance between two parallel wrench faces' },
  { term: 'Overall length (L)', meaning: 'length from one end of the part to the other' },
  { term: 'OD / ID', meaning: 'outside diameter / inside (bore) diameter' },
  { term: 'Cone-and-thread', meaning: 'a connection sealed by a cone seat drawn tight by a threaded nut' },
  { term: '37° flare', meaning: 'a flared tube seat at 37 degrees, as used in JIC fittings' },
  { term: 'NPT', meaning: 'US standard pipe taper thread, sealed on the threads' },
  { term: 'BSPP', meaning: 'British standard pipe parallel thread' },
  { term: 'UNF', meaning: 'Unified National fine thread' },
  { term: 'Left-hand (LH)', meaning: 'a thread that tightens when turned anti-clockwise' },
]
