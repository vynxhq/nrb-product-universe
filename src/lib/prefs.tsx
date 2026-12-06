/**
 * Visitor preferences: unit, theme and review mode.
 * Theme defaults to dark. The unit and the theme are remembered on the device and can travel in the link (?u=mm, ?theme=light).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import config from '../../site.config'
import type { Unit } from './types'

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

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [unit, setUnitState] = useState<Unit>(config.defaultUnit)
  const [theme, setThemeState] = useState<Theme>(config.defaultTheme)
  const [review, setReviewState] = useState(false)
  const [params, setParams] = useSearchParams()
  const location = useLocation()

  // The pre-rendered HTML is always public mode, inches, theme by script. Preferences are applied after hydration.
  useEffect(() => {
    const fromLink = params.get('u')
    const stored = readStored(UNIT_KEY)
    const next = fromLink === 'mm' || fromLink === 'in' ? fromLink : stored === 'mm' || stored === 'in' ? stored : config.defaultUnit
    if (next !== unit) setUnitState(next)
    const themeLink = params.get('theme')
    const themeStored = readStored(THEME_KEY)
    const nextTheme = themeLink === 'light' || themeLink === 'dark' ? themeLink : themeStored === 'light' || themeStored === 'dark' ? themeStored : config.defaultTheme
    if (nextTheme !== theme) setThemeState(nextTheme)
    applyTheme(nextTheme)
    if (params.get('review') === '1') {
      try {
        window.sessionStorage.setItem(REVIEW_KEY, '1')
      } catch {
        /* review mode then lasts for the page only */
      }
      setReviewState(true)
    } else {
      let remembered = false
      try {
        remembered = window.sessionStorage.getItem(REVIEW_KEY) === '1'
      } catch {
        remembered = false
      }
      if (remembered) setReviewState(true)
    }
    // Runs once after hydration: later changes go through the setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setUnit = useCallback(
    (next: Unit) => {
      setUnitState(next)
      writeStored(UNIT_KEY, next)
      const sp = new URLSearchParams(window.location.search)
      sp.set('u', next)
      window.history.replaceState(window.history.state, '', `${window.location.pathname}?${sp.toString()}${window.location.hash}`)
    },
    [],
  )

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next)
    writeStored(THEME_KEY, next)
    applyTheme(next)
  }, [])

  const toggleTheme = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme])

  const setReview = useCallback(
    (on: boolean) => {
      setReviewState(on)
      try {
        if (on) window.sessionStorage.setItem(REVIEW_KEY, '1')
        else window.sessionStorage.removeItem(REVIEW_KEY)
      } catch {
        /* nothing to remember */
      }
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
