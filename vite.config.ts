import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import config from './site.config.ts'

/**
 * Puts the launch switches from site.config.ts into the page template:
 * the default theme, the no-index tag for staging, and the analytics script when one is configured.
 */
function siteHtml(): Plugin {
  return {
    name: 'nrb-site-html',
    transformIndexHtml(html) {
      const head = [
        config.noIndex ? '<meta name="robots" content="noindex, nofollow" />' : '',
        config.analytics.enabled && config.analytics.scriptUrl
          ? `<script defer data-domain="${config.analytics.dataDomain}" src="${config.analytics.scriptUrl}"></script>`
          : '',
      ]
        .filter(Boolean)
        .join('\n    ')
      return html.replaceAll('__NRB_DEFAULT_THEME__', config.defaultTheme).replace('__NRB_HEAD__', () => head)
    },
  }
}

export default defineConfig({
  base: config.basePath,
  plugins: [react(), siteHtml()],
  build: {
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: true,
    assetsInlineLimit: 2048,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
})
