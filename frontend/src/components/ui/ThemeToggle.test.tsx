import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useUiStore } from '../../store/uiStore'
import { ThemeToggle } from './ThemeToggle'

let dark = false
let changed = () => {}

beforeEach(() => {
  dark = false
  useUiStore.setState({ theme: 'system' })
  vi.stubGlobal('matchMedia', () => ({
    get matches() { return dark },
    addEventListener: (_: string, listener: () => void) => { changed = listener },
    removeEventListener: () => {},
  }))
})
afterEach(() => vi.unstubAllGlobals())

const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed')

it('follows the device until the person chooses', () => {
  render(<ThemeToggle />)
  expect(pressed('Light')).toBe('true')
  act(() => { dark = true; changed() })
  expect(pressed('Dark')).toBe('true')
  fireEvent.click(screen.getByRole('button', { name: 'Light' }))
  expect(pressed('Light')).toBe('true')
  expect(useUiStore.getState().theme).toBe('light')
})
