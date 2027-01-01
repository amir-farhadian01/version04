import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it } from 'vitest'
import PanelSettings from './Settings'

it('leads to every setting that exists', () => {
  render(
    <MemoryRouter initialEntries={['/business/w1/settings']}>
      <Routes><Route path="/business/:workspaceId/settings" element={<PanelSettings />} /></Routes>
    </MemoryRouter>,
  )
  const to = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
  expect(to('Prices and your share')).toBe('/business/w1/prices')
  expect(to('Staff')).toBe('/business/w1/staff')
  expect(to('Documents')).toBe('/profile/kyc')
  expect(to('Your public page')).toBe('/biz/w1')
})
