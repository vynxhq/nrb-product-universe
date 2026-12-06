import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './app/App'
import { PrefsProvider } from './lib/prefs'
import './styles/global.css'

const base = import.meta.env.BASE_URL
const basename = base === '/' ? '' : base.replace(/\/$/, '')

// The HTML was rendered at build time; React attaches to it instead of drawing it again.
// In the development server nothing was pre-rendered, so it is drawn here.
const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <BrowserRouter basename={basename}>
      <PrefsProvider>
        <App />
      </PrefsProvider>
    </BrowserRouter>
  </StrictMode>
)

// A page served from an address other than the one it was drawn for (the 404 page, or a host that falls back to
// the home page) cannot be hydrated: it is drawn by the browser instead.
const here = window.location.pathname.slice(basename.length).replace(/\/$/, '') || '/'
const drawnFor = (root.dataset.path ?? here).replace(/\/$/, '') || '/'
if (here !== drawnFor) {
  root.replaceChildren()
  createRoot(root).render(app)
} else if (root.hasChildNodes()) hydrateRoot(root, app)
else createRoot(root).render(app)

// Offline tolerance: the service worker keeps a copy of every page and file that was opened, so the
// catalogue opens again without a connection. It is registered after the page has loaded, so it never
// delays the first screen, and a browser without support simply stays online-only.
if ('serviceWorker' in navigator) {
  const register = () => {
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {
      /* offline mode is a convenience: the site works without it */
    })
  }
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}
