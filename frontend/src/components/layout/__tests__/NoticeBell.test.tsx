import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { NoticeBell } from '../NoticeBell.js'

const get = vi.hoisted(() => vi.fn())
vi.mock('../../../lib/api.js', () => ({ default: { get } }))

it.each([[0, 'Notifications'], [3, 'Notifications, 3 new']])('says how many notices are new: %s', async (count, name) => {
  get.mockResolvedValue({ data: { count } })
  render(<MemoryRouter><NoticeBell /></MemoryRouter>)
  expect(await screen.findByRole('link', { name })).toHaveAttribute('href', '/app/activity')
})
