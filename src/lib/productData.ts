/** Product records: full data for one product, inlined in its pre-rendered page or fetched on demand. */
import { useEffect, useState } from 'react'
import type { Product } from './types'
import { withBase } from './base'

const cache = new Map<string, Product>()
let ssrProducts: Record<string, Product> | null = null

/** Used only by the build step, which pre-renders every product page. */
export function provideSsrProducts(map: Record<string, Product>): void {
  ssrProducts = map
}

export function ssrProduct(id: string): Product | null {
  return ssrProducts?.[id] ?? null
}

function inlineProduct(id: string): Product | null {
  if (typeof document === 'undefined') return null
  const el = document.getElementById('nrb-product-data')
  if (!el?.textContent) return null
  try {
    const data = JSON.parse(el.textContent) as Product
    return data.id === id ? data : null
  } catch {
    return null
  }
}

export async function loadProduct(id: string): Promise<Product> {
  const hit = cache.get(id)
  if (hit) return hit
  if (import.meta.env.SSR) {
    // At build time the records are read from disk. The build runs from the project root; the path is
    // not taken relative to this file, which ends up in a different folder once the code is split.
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    const file = resolve(process.cwd(), 'public', 'data', 'products', `${id}.json`)
    const data = JSON.parse(readFileSync(file, 'utf8')) as Product
    cache.set(id, data)
    return data
  }
  return fetch(withBase(`data/products/${encodeURIComponent(id)}.json`))
    .then((r) => {
      if (!r.ok) throw new Error(`No data for ${id}`)
      return r.json() as Promise<Product>
    })
    .then((data) => {
      cache.set(id, data)
      return data
    })
}

/** Every full record, for the review page. Loaded only when that page is opened. */
export async function loadAllProducts(ids: string[], concurrency = 8): Promise<Product[]> {
  const out: Product[] = new Array(ids.length)
  let next = 0
  const worker = async () => {
    while (next < ids.length) {
      const index = next++
      out[index] = await loadProduct(ids[index]!)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, ids.length) }, worker))
  return out
}

export function useProduct(id: string): { product: Product | null; status: 'ready' | 'loading' | 'missing' } {
  const [state, setState] = useState<{ product: Product | null; status: 'ready' | 'loading' | 'missing' }>(() => {
    const inline = inlineProduct(id)
    if (inline) return { product: inline, status: 'ready' }
    const hit = cache.get(id)
    if (hit) return { product: hit, status: 'ready' }
    return { product: null, status: 'loading' }
  })

  useEffect(() => {
    let alive = true
    if (state.status === 'ready' && state.product?.id === id) return
    loadProduct(id)
      .then((product) => alive && setState({ product, status: 'ready' }))
      .catch(() => alive && setState({ product: null, status: 'missing' }))
    return () => {
      alive = false
    }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  return state
}
