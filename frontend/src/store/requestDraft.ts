import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type When = 'asap' | 'this_week' | 'specific'
interface Draft { text: string; when: When; time: string; address: string; photos: File[] }
interface DraftState extends Draft { change: (draft: Partial<Draft>) => void; clear: () => void }

const EMPTY: Draft = { text: '', when: 'asap', time: '', address: '', photos: [] }

/** The request while it is written. It outlives signing in, but not the browser tab; photos do not outlive a reload. */
export const useRequestDraft = create<DraftState>()(persist(
  (set) => ({ ...EMPTY, change: (draft) => set(draft), clear: () => set(EMPTY) }),
  {
    name: 'neighborly-request',
    storage: createJSONStorage(() => sessionStorage),
    partialize: ({ text, when, time, address }) => ({ text, when, time, address }),
  },
))
