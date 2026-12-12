import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App.tsx';
import { theme } from '../../src/theme/theme.ts';

describe('App overview integration', () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(async () => {
    vi.restoreAllMocks();
    await act(async () => {
      root?.unmount();
    });
    container?.remove();
    root = null;
    container = null;
  });

  it('mounts overview telemetry, reacts to date-range changes, and navigates routes', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation((input) => {
        const url = String(input);
        if (url.startsWith('/api/health')) {
          return Promise.resolve(
            new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
          );
        }
        if (url.startsWith('/api/telemetry/summary')) {
          const days = url.includes('days=7') ? 7 : 30;
          return Promise.resolve(
            new Response(
              JSON.stringify({
                days,
                includeTest: true,
                currency: 'USD',
                orderCount: days === 7 ? 15 : 84,
                cancelledOrderCount: 1,
                refundedOrderCount: 1,
                grossTotalAmount: '4500.00',
                paidAmount: '4300.00',
                refundedAmount: '200.00',
                netRevenueAmount: days === 7 ? '1100.00' : '4100.00',
                lowStockCount: 3,
                webhookCounts: { queued: 1, processed: 40, failed: 0 },
              }),
              { status: 200 },
            ),
          );
        }
        if (url.startsWith('/api/telemetry/revenue/daily')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                days: 30,
                includeTest: true,
                currency: 'USD',
                series: [
                  {
                    date: '2026-12-01',
                    orderCount: 10,
                    grossTotalAmount: '1000.00',
                    paidAmount: '950.00',
                    refundedAmount: '50.00',
                    netRevenueAmount: '900.00',
                  },
                ],
              }),
              { status: 200 },
            ),
          );
        }
        if (url.startsWith('/api/telemetry/pipeline')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                failedLimit: 5,
                webhookCounts: { queued: 1, processed: 40, failed: 0 },
                recentFailures: [],
                latestReconciliation: null,
              }),
              { status: 200 },
            ),
          );
        }
        return Promise.resolve(new Response('{}', { status: 404 }));
      });

    container = document.createElement('div');
    container.id = 'root';
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <StrictMode>
          <ThemeProvider theme={theme}>
            <MemoryRouter initialEntries={['/']}>
              <App />
            </MemoryRouter>
          </ThemeProvider>
        </StrictMode>,
      );
    });

    await waitFor(() => {
      expect(screen.getByText('API: Online')).toBeInTheDocument();
      expect(screen.getAllByText('$1,100.00').length).toBeGreaterThan(0);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '30d' }));
    });

    await waitFor(() => {
      expect(screen.getAllByText('$4,100.00').length).toBeGreaterThan(0);
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/telemetry/summary?days=30&includeTest=true',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('link', { name: 'Orders' }));
    });
    expect(screen.getByRole('heading', { name: 'Orders' })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(
        screen.getByRole('link', { name: 'Low-Stock Inventory' }),
      );
    });
    expect(
      screen.getByRole('heading', { name: 'Low-Stock Inventory' }),
    ).toBeInTheDocument();
  });
});
