import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.tsx';
import { theme } from './theme/theme.ts';

function mockTelemetryFetch() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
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
            orderCount: 12,
            cancelledOrderCount: 0,
            refundedOrderCount: 0,
            grossTotalAmount: '1200.00',
            paidAmount: '1200.00',
            refundedAmount: '0.00',
            netRevenueAmount: '1200.00',
            lowStockCount: 1,
            webhookCounts: { queued: 0, processed: 12, failed: 0 },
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
            series: [],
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
            webhookCounts: { queued: 0, processed: 12, failed: 0 },
            recentFailures: [],
            latestReconciliation: null,
          }),
          { status: 200 },
        ),
      );
    }
    if (url.startsWith('/api/telemetry/orders')) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            limit: 20,
            offset: 0,
            financialStatus: null,
            includeTest: true,
            total: 0,
            items: [],
          }),
          { status: 200 },
        ),
      );
    }
    return Promise.resolve(new Response('{}', { status: 404 }));
  });
}

function renderApp(initialEntry = '/') {
  mockTelemetryFetch();

  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <App />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('App routing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the overview route at /', async () => {
    renderApp('/');
    expect(await screen.findByText('Quick Statistics')).toBeInTheDocument();
    expect(await screen.findByText('API: Online')).toBeInTheDocument();
  });

  it('renders the orders route at /orders', async () => {
    renderApp('/orders');
    expect(screen.getByRole('heading', { name: 'Orders' })).toBeInTheDocument();
    expect(
      await screen.findByText('No orders match the current filters.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('API: Online')).toBeInTheDocument();
  });

  it('renders the low-stock route at /low-stock', async () => {
    renderApp('/low-stock');
    expect(
      screen.getByRole('heading', { name: 'Low-Stock Inventory' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('API: Online')).toBeInTheDocument();
  });

  it('redirects unknown routes back to /', async () => {
    renderApp('/unknown-path');
    expect(await screen.findByText('Quick Statistics')).toBeInTheDocument();
    expect(await screen.findByText('API: Online')).toBeInTheDocument();
  });
});
