import { Moon, Sun } from 'lucide-react'
import { useMode } from '../../lib/theme.js'
import { useUiStore } from '../../store/uiStore.js'

const MODES = [
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon },
] as const

/** Light or dark. Until a person chooses, the app follows their device. */
export function ThemeToggle() {
  const current = useMode()
  const setTheme = useUiStore((s) => s.setTheme)

  return (
    <div role="group" aria-label="Light or dark mode" className="grid grid-cols-2 gap-1 rounded-nh-btn bg-nh-surface-elevated p-1">
      {MODES.map(({ mode, label, icon: Icon }) => (
        <button
          key={mode}
          type="button"
          aria-pressed={current === mode}
          onClick={() => setTheme(mode)}
          className={`flex h-11 items-center justify-center gap-2 rounded-lg border-0 text-base font-semibold cursor-pointer ${
            current === mode ? 'bg-nh-primary text-white' : 'bg-transparent text-nh-text-secondary'
          }`}
        >
          <Icon size={18} aria-hidden="true" /> {label}
        </button>
      ))}
    </div>
  )
}
