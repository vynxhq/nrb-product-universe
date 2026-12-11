import type { SVGProps } from 'react'

export type IconName =
  | 'search'
  | 'sun'
  | 'moon'
  | 'list'
  | 'copy'
  | 'close'
  | 'chevron'
  | 'check'
  | 'cube'
  | 'book'
  | 'share'
  | 'qr'
  | 'download'
  | 'mail'
  | 'whatsapp'
  | 'reset'
  | 'info'
  | 'warn'
  | 'plus'
  | 'minus'
  | 'trash'
  | 'menu'
  | 'external'
  | 'sliders'

const paths: Record<IconName, string> = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5',
  sun: 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  list: 'M4 7h16M4 12h16M4 17h16',
  copy: 'M9 9h11v11H9zM5 15V4h11',
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M9 6l6 6-6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
  book: 'M5 4h13a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4zM5 18a2 2 0 0 1 2-2h13M9 8h7',
  share: 'M4 12v7h16v-7M12 15V4M8.5 7.5L12 4l3.5 3.5',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM17 17h3v3h-3z',
  download: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  whatsapp: 'M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zM8.8 8.8c.2-.5.4-.5.7-.5h.5c.2 0 .4 0 .5.4l.7 1.6c.1.2 0 .4-.1.5l-.5.6c-.1.2-.1.3 0 .5a6 6 0 0 0 2.9 2.6c.2.1.4.1.5-.1l.6-.7c.2-.2.3-.2.5-.1l1.6.7c.3.1.4.3.4.5 0 .4-.2 1.3-.7 1.7-.5.5-1.3.7-2.1.4a9.5 9.5 0 0 1-5.3-4.7c-.5-1-.4-2 .1-2.6.2-.3.5-.6.7-.8z',
  reset: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.5',
  warn: 'M12 4l9 16H3zM12 10v5M12 17.5v.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  external: 'M14 5h5v5M19 5l-8 8M10 6H6v12h12v-4',
  sliders: 'M5 7h14M5 12h14M5 17h14M9 5v4M15 10v4M11 15v4',
}

/** One stroke icon set, drawn on a 24-unit grid. Every icon is decorative; buttons carry their own text label. */
export function Icon({ name, size = 20, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
      <path d={paths[name]} />
    </svg>
  )
}
