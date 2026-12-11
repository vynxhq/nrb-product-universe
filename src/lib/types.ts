export type EndCode = 'MP' | 'HP' | 'MPM' | 'HPM' | 'NPTM' | 'NPTF'
export type Unit = 'in' | 'mm'

/** One end of an adaptor or connector, as written by NRB. */
export interface End {
  size: string
  sizeIn: number
  code: EndCode
}

/** Dimensions confirmed by NRB's catalogue. A null means NRB has not published the value. */
export interface Dimensions {
  F: string | null
  L: string | null
  OD: string | null
  ID: string | null
}

/** One model parameter with the trail of where it came from. Review mode only. */
export interface GeometryParameter {
  inches: number
  mm: number
  text: string
  method: string
  confidence: 'High' | 'Medium' | 'Medium-low' | 'Low'
  basis: string
  checkFailed: boolean
}

/** Shape of the 3D model, used to draw the outline. Inches, relative to the left end and the axis. */
export interface Outline {
  length: number
  acrossCorners: number
  /** Stations along the axis: [x from the left end, half-height]. */
  profile: [number, number][]
  /** Diameters of the circles on each end face, smallest first. */
  leftFace: number[]
  rightFace: number[]
}

/** Everything the data file holds about one product. Loaded only on the product page and in review mode. */
export interface Product {
  id: string
  family: string
  familySlug: string
  partNumber: string
  partNumberIsDraft: boolean
  size: string
  dashSize: number | null
  pressure: { label: string; psi: number; bar: number }
  threadOrType: string | null
  ends: null | { t1: End; t2: End }
  materials: string[]
  dimensions: Dimensions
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
  /** Path of the 3D model under the site's base path, or null when the product has no model. */
  glb: string | null
  /** Path of the generated four-view drawing. Shown in review mode only: it prints model numbers. */
  sourceDrawing: string | null
  outline: Outline | null
}

/** The light record every list, filter and card works with. Bundled at build time. */
export interface Summary {
  id: string
  partNumber: string
  draft: boolean
  family: string
  familySlug: string
  size: string
  dashSize: number | null
  psi: number
  bar: number
  threadOrType: string | null
  ends: null | { t1: End; t2: End }
  materials: string[]
  /** Where the dimensions come from, as the data file names the source. */
  source: string
  /** True when the dimensions come from NRB's own catalogue. */
  confirmed: boolean
  hasModel: boolean
  dims: Dimensions
  /** Dash numbers this product is made in: one for a dash-numbered family, one per end otherwise. */
  sizeKeys: number[]
  /** Thread series and connection codes, as filter keys. */
  threadKeys: string[]
  /** End codes (MP, HP, MPM, HPM, NPTM, NPTF). */
  endCodes: EndCode[]
  /** Path of a small rendered picture of the model under the site's base path, or null. */
  thumb: string | null
  /** Silhouette of the 3D model for the small drawings in lists: [x from the left end, half-height] in inches. Null when there is no model. */
  profile: [number, number][] | null
}

export interface Family {
  slug: string
  name: string
  description: string
  count: number
}
