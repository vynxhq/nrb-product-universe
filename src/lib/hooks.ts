import { useEffect, useState } from 'react'

/** True while the viewport is narrower than 640 px: the drawing switches to its single-column layout. */
export function useNarrow(maxWidth = 640): boolean {
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${maxWidth - 0.02}px)`)
    const update = () => setNarrow(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [maxWidth])
  return narrow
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
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.body.removeChild(area)
  return ok
}
