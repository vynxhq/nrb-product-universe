import { defineConfig } from '@playwright/test'
import config from './site.config.ts'

/**
 * End-to-end pass against the production build, served from the GitHub Pages sub-path exactly as it
 * will be published. Three viewports: phone, tablet, desktop.
 *
 * The build is made here unless a server is already running on the port (NRB_E2E_REUSE=1), so a slow
 * rebuild can be skipped while writing tests.
 */
const port = 4173
const basePath = config.basePath as string

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    // a wrong locator fails in half a minute instead of holding the run
    actionTimeout: 15_000,
    // every test starts with an empty device: no remembered theme, unit or request list
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'mobile', use: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
    { name: 'tablet', use: { viewport: { width: 768, height: 1024 } } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}${basePath}`,
    reuseExistingServer: process.env.NRB_E2E_REUSE === '1',
    timeout: 120_000,
  },
})
