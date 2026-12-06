import config from '../../site.config'

type Properties = Record<string, string | number>

/**
 * Counts one thing a visitor did. Nothing leaves the browser unless analytics is switched on in
 * site.config.ts and the counting script is configured there: while it is off this does nothing at all.
 * A property names the family, never the part number or anything about the visitor.
 */
export function track(event: string, properties: Properties = {}): void {
  if (!config.analytics.enabled) return
  const w = window as unknown as { plausible?: (event: string, options: { props: Properties }) => void; umami?: { track: (event: string, properties: Properties) => void } }
  // Plausible's script and Umami's script are recognised; if the script has not finished loading, the event is not counted
  if (typeof w.plausible === 'function') w.plausible(event, { props: properties })
  else w.umami?.track(event, properties)
}
