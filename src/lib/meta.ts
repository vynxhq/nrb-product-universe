import { useEffect } from 'react'
import config from '../../site.config'

export interface PageMeta {
  title: string
  description: string
}

/** Sets the document title and description after a client-side navigation. Pre-rendered pages already carry them. */
export function usePageMeta(meta: PageMeta) {
  useEffect(() => {
    applyMeta(meta)
  }, [meta.title, meta.description])
}

export function applyMeta(meta: PageMeta) {
  document.title = meta.title
  let el = document.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute('name', 'description')
    document.head.appendChild(el)
  }
  el.setAttribute('content', meta.description)
}

export const brandTitle = (page: string) => `${page} · ${config.brand}`
