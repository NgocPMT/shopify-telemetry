import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardLayout } from '../components/DashboardLayout.tsx';
import { theme } from '../theme/theme.ts';
import { LowStockItemsPage } from './LowStockItemsPage.tsx';

function mockLowStockApi() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input);
    if (url.startsWith('/api/health')) {
      return Promise.resolve(
        new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
      );
    }
    if (url.startsWith('/api/telemetry/inventory/low-stock')) {
      const parsed = new URL(url, 'http://localhost');
      const limit = Number(parsed.searchParams.get('limit') ?? '20');
      const offset = Number(parsed.searchParams.get('offset') ?? '0');

      return Promise.resolve(
        new Response(
          JSON.stringify({
            limit,
            offset,
            threshold: null,
            total: 25,
            items: [
              {
                shopifyInventoryItemId: offset === 0 ? 'inv-1' : 'inv-21',
                shopifyLocationId: 'loc-1',
                locationName: 'Main Warehouse',
                sku: offset === 0 ? 'SKU-LOW-1' : 'SKU-LOW-21',
                productTitle: 'Canvas Tote',
                variantTitle: 'Natural / M',
                available: 2,
                lowStockThreshold: 10,
                tracked: true,
                shopifyUpdatedAt: '2026-12-10T10:00:00.000Z',
              },
              {
                shopifyInventoryItemId: 'inv-2',
                shopifyLocationId: 'loc-2',
                locationName: null,
                sku: null,
                productTitle: 'Ceramic Mug',
                variantTitle: null,
                available: 10,
                lowStockThreshold: 10,
                tracked: true,
                shopifyUpdatedAt: '2026-12-10T10:05:00.000Z',
              },
            ],
          }),
          { status: 200 },
        ),
      );
    }
    return Promise.resolve(new Response('{}', { status: 404 }));
  });
}

function renderLowStockRoute() {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/low-stock']}>
        <Routes>
          <Route element={<DashboardLayout />}>
            <Route path="low-stock" element={<LowStockItemsPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('LowStockItemsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads paginated low-stock items and highlights items below threshold', async () => {
    const fetchMock = mockLowStockApi();
    renderLowStockRoute();

    expect(await screen.findByText('SKU-LOW-1')).toBeInTheDocument();
    expect(screen.getByText('Canvas Tote')).toBeInTheDocument();
    expect(screen.getByText('Natural / M')).toBeInTheDocument();
    expect(screen.getByText('Main Warehouse')).toBeInTheDocument();

    // Item below threshold (2 < 10) is highlighted with an MUI Chip
    const lowChip = screen.getByText('2').closest('.MuiChip-root');
    expect(lowChip).toBeInTheDocument();
    expect(lowChip).toHaveClass('MuiChip-colorError');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/telemetry/inventory/low-stock?limit=10&offset=0',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(await screen.findByText('SKU-LOW-21')).toBeInTheDocument();
  });

  it('renders an error alert when the API request fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.startsWith('/api/health')) {
        return Promise.resolve(
          new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ message: 'Server error' }), {
          status: 500,
        }),
      );
    });

    renderLowStockRoute();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
