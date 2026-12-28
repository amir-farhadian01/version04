import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { useUiStore } from '../../store/uiStore'
import { LanguagePicker } from './LanguagePicker'

afterEach(() => { useUiStore.setState({ language: null }) })

it('changes the language, and names each one in itself', () => {
  useUiStore.setState({ language: 'en' })
  render(<LanguagePicker />)
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['English', 'Français', '简体中文', '繁體中文', 'हिन्दी', 'اردو', 'فارسی'])
  fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), { target: { value: 'fa' } })
  expect(useUiStore.getState().language).toBe('fa')
  expect(screen.getByRole('combobox', { name: 'زبان' })).toBeInTheDocument()
})
