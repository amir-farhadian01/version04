// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

const packages = vi.hoisted(() => [] as object[]);
const post = vi.hoisted(() => vi.fn(async (_url: string, body: { name: string; finalPrice: number }) => {
  packages.push({ id: 'p1', description: null, currency: 'CAD', bookingMode: 'direct_booking', isActive: true, archivedAt: null,
    sortOrder: 0, margin: { bomCost: 0, finalPrice: 120, margin: 120, marginPercent: 100 }, _count: { bom: 0 }, serviceCatalog: null, ...body });
  return { data: {} };
}));
vi.mock('../../../lib/api', () => ({ default: {
  get: vi.fn(async (url: string) => ({ data: url === '/service-catalog' ? [{ id: 's1', name: 'Home Cleaning' }] : [...packages] })), post,
} }));
import MyPackagesPage from '../MyPackagesPage';

afterEach(cleanup);

it('shows a new package right after it is saved, without empty figures', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/business/w1/packages']}>
        <Routes><Route path="/business/:workspaceId/packages" element={<MyPackagesPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByText('No packages yet');
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  await screen.findByRole('option', { name: 'Home Cleaning' });
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 's1' } });
  fireEvent.change(screen.getByPlaceholderText(/Basic Haircut/), { target: { value: 'Two-hour clean' } });
  fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '120' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  expect(await screen.findByText('Two-hour clean')).toBeTruthy();
  expect(screen.queryByText(/Margin|material/)).toBeNull();
});
