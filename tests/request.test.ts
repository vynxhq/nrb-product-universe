import { beforeEach, describe, expect, it } from 'vitest'
import { lineFromProduct } from '../src/lib/enquiry'
import { byId } from '../src/lib/products'
import { requestCount, useRequest } from '../src/lib/request'

// a small stand-in for the browser's storage, so the list can be read back as after a reload
const store = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
})

const adaptor = byId('adpt-4mp-6mpm')!
const nut = byId('nut-04-unf')!

beforeEach(() => {
  store.clear()
  useRequest.getState().replace([])
})

describe('the request list', () => {
  it('starts empty', () => {
    expect(useRequest.getState().lines).toEqual([])
    expect(requestCount([])).toBe(0)
  })

  it('adds a line', () => {
    useRequest.getState().add(lineFromProduct(adaptor))
    expect(useRequest.getState().lines.map((l) => l.partNumber)).toEqual(['ADPT 4MP-6MPM'])
  })

  it('adds the quantities when the same product is added again in the same material', () => {
    useRequest.getState().add(lineFromProduct(adaptor, 'SS316L', 5))
    useRequest.getState().add(lineFromProduct(adaptor, 'SS316L', 3))
    expect(useRequest.getState().lines.length).toBe(1)
    expect(useRequest.getState().lines[0]!.qty).toBe(8)
  })

  it('keeps other materials as separate lines', () => {
    useRequest.getState().add(lineFromProduct(adaptor, 'SS304L', 5))
    useRequest.getState().add(lineFromProduct(adaptor, 'SS316L', 5))
    expect(useRequest.getState().lines.length).toBe(2)
  })

  it('holds several products with their quantities', () => {
    useRequest.getState().add(lineFromProduct(adaptor, '', 5))
    useRequest.getState().add(lineFromProduct(nut, 'Brass', 100))
    const lines = useRequest.getState().lines
    expect(lines.length).toBe(2)
    expect(requestCount(lines)).toBe(105)
  })

  it('changes the quantity and the material of a line', () => {
    useRequest.getState().add(lineFromProduct(adaptor, 'SS304L', 5))
    const key = useRequest.getState().lines[0]!.key
    useRequest.getState().update(key, { qty: 50 })
    expect(useRequest.getState().lines[0]!.qty).toBe(50)
    useRequest.getState().update(useRequest.getState().lines[0]!.key, { material: 'SS316L' })
    expect(useRequest.getState().lines[0]).toMatchObject({ material: 'SS316L', key: 'adpt-4mp-6mpm|SS316L', qty: 50 })
  })

  it('removes one line and clears the list', () => {
    useRequest.getState().add(lineFromProduct(adaptor))
    useRequest.getState().add(lineFromProduct(nut))
    useRequest.getState().remove(useRequest.getState().lines[0]!.key)
    expect(useRequest.getState().lines.map((l) => l.partNumber)).toEqual(['NUT-04-UNF'])
    useRequest.getState().clear()
    expect(useRequest.getState().lines).toEqual([])
  })

  it('replaces the whole list, as a shared link does', () => {
    useRequest.getState().add(lineFromProduct(adaptor))
    useRequest.getState().replace([lineFromProduct(nut, '', 4)])
    expect(useRequest.getState().lines.map((l) => [l.partNumber, l.qty])).toEqual([['NUT-04-UNF', 4]])
  })

  it('ignores a change to a line that is not there', () => {
    useRequest.getState().add(lineFromProduct(adaptor))
    useRequest.getState().update('no-such-line', { qty: 9 })
    expect(useRequest.getState().lines[0]!.qty).toBe(1)
  })
})
