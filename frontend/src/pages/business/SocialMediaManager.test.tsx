import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import SocialMediaManager from './SocialMediaManager'

vi.mock('../../lib/api', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: { data: [], total: 0, totalPages: 1 } }),
  },
}))

describe('SocialMediaManager', () => {
  it('keeps focus on the selected tab after its state changes', () => {
    render(
      <MemoryRouter initialEntries={['/business/workspace-1/social']}>
        <Routes>
          <Route path="/business/:workspaceId/social" element={<SocialMediaManager />} />
        </Routes>
      </MemoryRouter>,
    )

    const storiesTab = screen.getByRole('button', { name: 'Stories (0)' })
    storiesTab.focus()
    fireEvent.click(storiesTab)

    expect(storiesTab).toHaveFocus()
  })
})
