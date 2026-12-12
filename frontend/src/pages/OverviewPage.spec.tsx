import { ThemeProvider } from '@mui/material/styles';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardLayout } from '../components/DashboardLayout.tsx';
import { theme } from '../theme/theme.ts';
import { OverviewPage } from './OverviewPage.tsx';

function mockOverviewEndpoints() {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input);
    if (url.startsWith('/api/health')) {
      return Promise.resolve(
        new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
      );
    }
    if (url.startsWith('/api/telemetry/summary')) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            days: 30,
            includeTest: true,
            currency: 'USD',
            orderCount: 48,
            cancelledOrderCount: 2,
            refundedOrderCount: 1,
            grossTotalAmount: '6200.00',
            paidAmount: '5900.00',
            refundedAmount: '150.00',
            netRevenueAmount: '5750.00',
            lowStockCount: 5,
            webhookCounts: { queued: 1, processed: 60, failed: 0 },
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
                grossTotalAmount: '1200.00',
                paidAmount: '1200.00',
                refundedAmount: '0.00',
                netRevenueAmount: '1200.00',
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
            webhookCounts: { queued: 1, processed: 60, failed: 0 },
            recentFailures: [],
            latestReconciliation: null,
          }),
          { status: 200 },
        ),
      );
    }
    return Promise.resolve(new Response('{}', { status: 404 }));
  });
}

describe('OverviewPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches summary, daily revenue, and pipeline health and renders all overview sections', async () => {
    mockOverviewEndpoints();

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route element={<DashboardLayout />}>
              <Route index element={<OverviewPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect((await screen.findAllByText('$5,750.00')).length).toBeGreaterThan(0);
    expect(screen.getByText('Quick Statistics')).toBeInTheDocument();
    expect(screen.getByText('Total Revenue')).toBeInTheDocument();
    expect(screen.getByText('Statistics')).toBeInTheDocument();
    expect(screen.getByText('Revenue Breakdown')).toBeInTheDocument();
    expect(screen.getByText('Webhook Pipeline')).toBeInTheDocument();
  });

  it('shows an error alert when telemetry endpoints fail', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.startsWith('/api/health')) {
        return Promise.resolve(
          new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ message: 'Telemetry unavailable' }), {
          status: 500,
        }),
      );
    });

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route element={<DashboardLayout />}>
              <Route index element={<OverviewPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Telemetry unavailable',
      );
    });
  });
});
