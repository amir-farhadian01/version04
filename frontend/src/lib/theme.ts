import { useSyncExternalStore } from 'react'
import { useUiStore } from '../store/uiStore.js'

const deviceDark = () => window.matchMedia?.('(prefers-color-scheme: dark)')

function watchDevice(changed: () => void) {
  const query = deviceDark()
  query?.addEventListener('change', changed)
  return () => query?.removeEventListener('change', changed)
}

/** The mode on screen: the person's choice, or the mode of the device until they choose. */
export function useMode(): 'light' | 'dark' {
  const theme = useUiStore((state) => state.theme)
  const device = useSyncExternalStore(watchDevice, () => (deviceDark()?.matches ? 'dark' : 'light'))
  return theme === 'system' ? device : theme
}
