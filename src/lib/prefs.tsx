/**
 * Visitor preferences: unit, theme and review mode.
 * Theme defaults to dark. The unit and the theme are remembered on the device and can travel in the link (?u=mm, ?theme=light).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import config from '../../site.config'
import type { Unit } from './types'
import { useHydrated } from './hooks'

export type Theme = 'dark' | 'light'

interface Prefs {
  unit: Unit
  setUnit: (unit: Unit) => void
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
  review: boolean
  setReview: (on: boolean) => void
}

const PrefsContext = createContext<Prefs | null>(null)

const UNIT_KEY = 'nrb-unit'
const THEME_KEY = 'nrb-theme'
const REVIEW_KEY = 'nrb-review'

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* storage unavailable: the choice lasts for the visit only */
  }
}

function readSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function writeSession(key: string, value: string | null) {
  try {
    if (value) window.sessionStorage.setItem(key, value)
    else window.sessionStorage.removeItem(key)
  } catch {
    /* nothing to remember */
  }
}

/** Another tab changing a preference updates this one too. */
function subscribePrefs(onChange: () => void) {
  window.addEventListener('storage', onChange)
  return () => window.removeEventListener('storage', onChange)
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  // What the visitor chose in this tab. Until then the link, then the stored choice, then the default decides.
  const [unitChoice, setUnitChoice] = useState<Unit | null>(null)
  const [themeChoice, setThemeChoice] = useState<Theme | null>(null)
  const [reviewChoice, setReviewChoice] = useState<boolean | null>(null)
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  // The pre-rendered HTML is always inches, the default theme and public mode. The device's own
  // settings apply from the first render after hydration, never during it.
  const storedUnit = useSyncExternalStore(subscribePrefs, () => readStored(UNIT_KEY), () => null)
  const storedTheme = useSyncExternalStore(subscribePrefs, () => readStored(THEME_KEY), () => null)
  const storedReview = useSyncExternalStore(subscribePrefs, () => readSession(REVIEW_KEY) === '1', () => false)
  // Values written in the address bar are read only once the page has hydrated.
  const hydrated = useHydrated()
  const linkUnit = hydrated ? params.get('u') : null
  const linkTheme = hydrated ? params.get('theme') : null

  const unit = unitChoice ?? (linkUnit === 'mm' || linkUnit === 'in' ? linkUnit : storedUnit === 'mm' || storedUnit === 'in' ? storedUnit : config.defaultUnit)
  const theme = themeChoice ?? (linkTheme === 'light' || linkTheme === 'dark' ? linkTheme : storedTheme === 'light' || storedTheme === 'dark' ? storedTheme : config.defaultTheme)
  const review = reviewChoice ?? ((hydrated && params.get('review') === '1') || storedReview)

  useEffect(() => applyTheme(theme), [theme])
  useEffect(() => {
    if (review) writeSession(REVIEW_KEY, '1')
  }, [review])

  const setUnit = useCallback((next: Unit) => {
    setUnitChoice(next)
    writeStored(UNIT_KEY, next)
    const sp = new URLSearchParams(window.location.search)
    sp.set('u', next)
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?${sp.toString()}${window.location.hash}`)
  }, [])

  const setTheme = useCallback((next: Theme) => {
    setThemeChoice(next)
    writeStored(THEME_KEY, next)
    applyTheme(next)
  }, [])

  const toggleTheme = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme])

  const setReview = useCallback(
    (on: boolean) => {
      setReviewChoice(on)
      writeSession(REVIEW_KEY, on ? '1' : null)
      const sp = new URLSearchParams(window.location.search)
      if (on) sp.set('review', '1')
      else sp.delete('review')
      setParams(sp, { replace: true, preventScrollReset: true })
    },
    [setParams],
  )

  // Keep ?u in step with the unit on every navigation so a shared link carries it.
  useEffect(() => {
    if (location.search && params.get('u') !== unit && params.has('u')) {
      const sp = new URLSearchParams(location.search)
      sp.set('u', unit)
      setParams(sp, { replace: true, preventScrollReset: true })
    }
  }, [location.search, location.pathname]) // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo<Prefs>(
    () => ({ unit, setUnit, theme, setTheme, toggleTheme, review, setReview }),
    [unit, setUnit, theme, setTheme, toggleTheme, review, setReview],
  )
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>
}

export function usePrefs(): Prefs {
  const prefs = useContext(PrefsContext)
  if (!prefs) throw new Error('usePrefs must be used inside PrefsProvider')
  return prefs
}
