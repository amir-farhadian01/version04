import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Language } from '../i18n'

export type Theme = 'light' | 'dark' | 'system'

interface Notification {
  id: string
  type: 'success' | 'error' | 'info' | 'warning'
  title: string
  message?: string
  read: boolean
  createdAt: string
}

interface UiState {
  sidebarOpen: boolean
  theme: Theme
  /** Null until the person chooses: the app follows the language of the device. */
  language: Language | null
  notifications: Notification[]
  unreadCount: number
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  setTheme: (theme: Theme) => void
  setLanguage: (language: Language) => void
  addNotification: (notif: Omit<Notification, 'id' | 'read' | 'createdAt'>) => void
  markNotificationRead: (id: string) => void
  clearNotifications: () => void
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarOpen: false,
      theme: 'system',
      language: null,
      notifications: [],
      unreadCount: 0,

      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),

      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      setTheme: (theme) => set({ theme }),

      setLanguage: (language) => set({ language }),

      addNotification: (notif) =>
        set((s) => {
          const id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
          const newNotif: Notification = {
            ...notif,
            id,
            read: false,
            createdAt: new Date().toISOString(),
          }
          return {
            notifications: [newNotif, ...s.notifications],
            unreadCount: s.unreadCount + 1,
          }
        }),

      markNotificationRead: (id) =>
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
          unreadCount: Math.max(0, s.unreadCount - 1),
        })),

      clearNotifications: () => set({ notifications: [], unreadCount: 0 }),
    }),
    {
      name: 'neighborly-ui',
      // Before version 1 nobody could choose, and 'dark' was only the default.
      version: 1,
      migrate: (saved) => ({ ...(saved as Partial<UiState>), theme: 'system' }) as UiState,
      partialize: (state) => ({ theme: state.theme, language: state.language, sidebarOpen: state.sidebarOpen }),
    }
  )
)
