import { useEffect, useState, useSyncExternalStore } from 'react'

const noopSubscribe = () => () => {}

/**
 * False on the pre-rendered page and during hydration, true from the first render after it.
 * Pages that pre-render in their default state read the address bar only once this is true,
 * so what the browser draws first always matches the HTML it was given.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false)
}

/** True while the viewport is narrower than 640 px: the drawing switches to its single-column layout. */
export function useNarrow(maxWidth = 640): boolean {
  const subscribe = (onChange: () => void) => {
    const mq = window.matchMedia(`(max-width: ${maxWidth - 0.02}px)`)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }
  return useSyncExternalStore(subscribe, () => window.matchMedia(`(max-width: ${maxWidth - 0.02}px)`).matches, () => false)
}

/** Runs a callback once, the first time the visitor shows intent (pointer, touch, scroll, key) in the page area. */
export function useIntent(): boolean {
  const [intent, setIntent] = useState(false)
  useEffect(() => {
    if (intent) return
    const events = ['pointerdown', 'pointermove', 'touchstart', 'scroll', 'keydown'] as const
    let timer = 0
    const fire = () => {
      // a short delay keeps the first paint and the first response free of heavy work
      timer = window.setTimeout(() => setIntent(true), 350)
      for (const e of events) window.removeEventListener(e, fire)
    }
    for (const e of events) window.addEventListener(e, fire, { passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const e of events) window.removeEventListener(e, fire)
    }
  }, [intent])
  return intent
}

export function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text))
  return Promise.resolve(fallbackCopy(text))
}

function fallbackCopy(text: string): boolean {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  let ok: boolean
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.body.removeChild(area)
  return ok
}
