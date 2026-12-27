import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Providers } from '../../app/providers'
import { useUiStore } from '../../store/uiStore'
import { ThemeToggle } from './ThemeToggle'

let dark = false
const listeners = new Set<() => void>()

beforeEach(() => {
  dark = false
  useUiStore.setState({ theme: 'system' })
  vi.stubGlobal('matchMedia', () => ({
    get matches() { return dark },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }))
})
afterEach(() => vi.unstubAllGlobals())

const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed')

it('follows the device until the person chooses', () => {
  render(<Providers><ThemeToggle /></Providers>)
  expect(pressed('Light')).toBe('true')
  act(() => { dark = true; listeners.forEach((tell) => tell()) })
  expect(pressed('Dark')).toBe('true')
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  fireEvent.click(screen.getByRole('button', { name: 'Light' }))
  expect(pressed('Light')).toBe('true')
  expect(useUiStore.getState().theme).toBe('light')
  expect(document.documentElement).toHaveAttribute('data-theme', 'light')
})
