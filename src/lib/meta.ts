import { useEffect } from 'react'
import config from '../../site.config'

export interface PageMeta {
  title: string
  description: string
}

/** Sets the document title and description after a client-side navigation. Pre-rendered pages already carry them. */
export function usePageMeta(meta: PageMeta) {
  const { title, description } = meta
  useEffect(() => {
    applyMeta(title, description)
  }, [title, description])
}

export function applyMeta(title: string, description: string) {
  document.title = title
  let el = document.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute('name', 'description')
    document.head.appendChild(el)
  }
  el.setAttribute('content', description)
}

export const brandTitle = (page: string) => `${page} · ${config.brand}`
