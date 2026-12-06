/**
 * The request list. Kept on the visitor's device only (browser storage) until they press Email or WhatsApp.
 * Nothing is sent to any server.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { RequestLine } from './enquiry'

interface RequestState {
  lines: RequestLine[]
  add: (line: RequestLine) => void
  update: (key: string, patch: Partial<RequestLine>) => void
  remove: (key: string) => void
  clear: () => void
  replace: (lines: RequestLine[]) => void
}

export const useRequest = create<RequestState>()(
  persist(
    (set) => ({
      lines: [],
      // The same product in the same material is one line with the quantities added.
      add: (line) =>
        set((s) => {
          const existing = s.lines.find((l) => l.key === line.key)
          if (existing) return { lines: s.lines.map((l) => (l.key === line.key ? { ...l, qty: l.qty + line.qty } : l)) }
          return { lines: [...s.lines, line] }
        }),
      update: (key, patch) => set((s) => ({ lines: s.lines.map((l) => (l.key === key ? { ...l, ...patch, key: patch.material !== undefined ? `${l.productId}|${patch.material}` : l.key } : l)) })),
      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      clear: () => set({ lines: [] }),
      replace: (lines) => set({ lines }),
    }),
    { name: 'nrb-request' },
  ),
)

export const requestCount = (lines: RequestLine[]) => lines.reduce((n, l) => n + l.qty, 0)
