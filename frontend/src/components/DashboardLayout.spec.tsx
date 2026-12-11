import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../theme/theme.ts';
import { DashboardLayout } from './DashboardLayout.tsx';
import { useDashboardFilters } from './dashboardFilters.ts';

function FilterProbe({ label }: { label: string }) {
  const { days, includeTest, refreshTick } = useDashboardFilters();
  return (
    <div>
      <h1>{label}</h1>
      <span data-testid="filter-state">
        {`${days}|${String(includeTest)}|${refreshTick}`}
      </span>
    </div>
  );
}

function renderWithLayout(initialEntry = '/') {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route element={<DashboardLayout />}>
            <Route index element={<FilterProbe label="Overview" />} />
            <Route path="orders" element={<FilterProbe label="Orders" />} />
            <Route
              path="low-stock"
              element={<FilterProbe label="Low-Stock Inventory" />}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('DashboardLayout', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders navigation links and displays Online status when health succeeds', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
      ),
    );

    renderWithLayout('/');

    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Orders' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Low-Stock Inventory' }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('API: Online')).toBeInTheDocument();
    });
  });

  it('displays Offline status when health check fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network down'));

    renderWithLayout('/');

    await waitFor(() => {
      expect(screen.getByText('API: Offline')).toBeInTheDocument();
    });
  });

  it('navigates between routes and updates shared filter controls', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
      ),
    );

    renderWithLayout('/');
    expect(screen.getByTestId('filter-state')).toHaveTextContent('30|true|0');

    fireEvent.click(screen.getByRole('button', { name: '7d' }));
    expect(screen.getByTestId('filter-state')).toHaveTextContent('7|true|0');

    fireEvent.click(
      screen.getByRole('switch', { name: 'Include Test Orders' }),
    );
    expect(screen.getByTestId('filter-state')).toHaveTextContent('7|false|0');

    fireEvent.click(screen.getByRole('button', { name: 'Refresh telemetry' }));
    expect(screen.getByTestId('filter-state')).toHaveTextContent('7|false|1');

    fireEvent.click(screen.getByRole('link', { name: 'Orders' }));
    expect(screen.getByRole('heading', { name: 'Orders' })).toBeInTheDocument();
  });
});
