import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { useAuthStore } from './authStore'

export type When = 'asap' | 'this_week' | 'specific'
interface Draft { text: string; when: When; time: string; address: string; photos: File[] }
interface DraftState extends Draft { owner: string | null; change: (draft: Partial<Draft>) => void; clear: () => void }

const EMPTY: Draft = { text: '', when: 'asap', time: '', address: '', photos: [] }

/**
 * The request while it is written. It outlives signing in, but not the browser tab; photos do not outlive a reload.
 * Written by somebody who is signed in, it is only for them; a visitor takes it along when signing in.
 */
export const useRequestDraft = create<DraftState>()(persist(
  (set) => ({
    ...EMPTY,
    owner: null,
    change: (draft) => set({ ...draft, owner: useAuthStore.getState().user?.id ?? null }),
    clear: () => set({ ...EMPTY, owner: null }),
  }),
  {
    name: 'neighborly-request',
    storage: createJSONStorage(() => sessionStorage),
    partialize: ({ text, when, time, address, owner }) => ({ text, when, time, address, owner }),
  },
))
