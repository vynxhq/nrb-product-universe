/**
 * Copies the pipeline's output (03 Output Files/webapp-data, next to the project) into the repository's
 * own webapp-data folder, so the repository builds on its own, as GitHub Actions needs it to.
 * Source and destination can be overridden:  NRB_DATA_FROM=... NRB_DATA_TO=... node scripts/sync-data.mjs
 * Usage: node scripts/sync-data.mjs   (run after the pipeline has written new files)
 */
import { cpSync, existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const from = process.env.NRB_DATA_FROM ?? path.resolve(projectRoot, '..', 'webapp-data')
const to = process.env.NRB_DATA_TO ?? path.join(projectRoot, 'webapp-data')

if (!existsSync(path.join(from, 'products.json'))) {
  console.error(`sync-data: nothing to copy: ${from} holds no products.json`)
  process.exit(1)
}
const products = JSON.parse(readFileSync(path.join(from, 'products.json'), 'utf8')).products.length

rmSync(to, { recursive: true, force: true })
cpSync(from, to, { recursive: true })
console.log(`sync-data: copied ${products} products and their models from ${from} to ${to}`)
