import { expect, it, vi } from 'vitest'

const state = { enabled: false }
vi.mock('../site.config', () => ({ default: { analytics: state } }))

const { track } = await import('../src/lib/track')

it('counts nothing, and touches nothing, while analytics is off', () => {
  const plausible = vi.fn()
  ;(globalThis as unknown as { window: { plausible?: unknown } }).window = { plausible }
  track('Added to request list', { family: 'Adaptor' })
  expect(plausible).not.toHaveBeenCalled()
})

it('counts with the script that is on the page when analytics is on', () => {
  state.enabled = true
  const plausible = vi.fn()
  ;(globalThis as unknown as { window: { plausible?: unknown } }).window = { plausible }
  track('Datasheet PDF', { family: 'Adaptor' })
  expect(plausible).toHaveBeenCalledWith('Datasheet PDF', { props: { family: 'Adaptor' } })
  state.enabled = false
})
